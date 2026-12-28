import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import './css/tenantdialog.css'

const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })

function longDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-PH', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

/* Today's date in the computer's own time zone, as YYYY-MM-DD */
function todayIso() {
  const n = new Date()
  const mm = String(n.getMonth() + 1).padStart(2, '0')
  const dd = String(n.getDate()).padStart(2, '0')
  return `${n.getFullYear()}-${mm}-${dd}`
}

/* "8,500" or "8500.50" -> number. Returns null when the text is not a valid amount. */
function parseMoney(text) {
  const clean = text.replace(/[₱,\s]/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null
  const n = Number(clean)
  return n <= 99999999.99 ? n : null
}

function Row({ label, children }) {
  return (
    <div className="td__row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function RentEditor({ tenant, onUpdated, disabled }) {
  const [text, setText] = useState(Number(tenant.monthly_rent ?? 0).toFixed(2))
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)

  const rent = parseMoney(text)
  const changed = rent !== Number(tenant.monthly_rent ?? 0)

  async function save(e) {
    e.preventDefault()
    setFailed(false)
    if (!(rent > 0)) {
      setFailed(true)
      setMessage('Enter an amount like 3000 or 3,000.50.')
      return
    }

    setSaving(true)
    const { data, error } = await supabase
      .from('tenants')
      .update({ monthly_rent: rent })
      .eq('id', tenant.id)
      .is('moved_out_at', null)
      .select('*')
    setSaving(false)

    if (error || !data?.length) {
      setFailed(true)
      setMessage(`Couldn’t save the rent. ${error?.message ?? 'Sign in again and retry.'}`)
      return
    }
    setText(Number(data[0].monthly_rent).toFixed(2))
    setMessage('Saved. This rent applies from the next charge.')
    onUpdated(data[0])
  }

  return (
    <form className="td__due" onSubmit={save} noValidate>
      <label htmlFor="td-rent">Monthly rent</label>
      <div className="td__due-row">
        <div className="td__money">
          <span aria-hidden="true">₱</span>
          <input
            id="td-rent"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setMessage('')
              setFailed(false)
            }}
            disabled={saving || disabled}
          />
        </div>
        <button type="submit" className="td__btn td__btn--primary" disabled={!changed || saving || disabled}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
      <p className={failed ? 'td__due-msg td__due-msg--error' : 'td__due-msg'} role="status">
        {message}
      </p>
    </form>
  )
}

export default function TenantDialog({ roomName, tenant, onClose, onRemoved, onUpdated }) {
  const ref = useRef(null)
  const depositRef = useRef(null)
  const savedDue = Number(tenant.amount_due ?? 0)

  // Amount due
  const [dueText, setDueText] = useState(savedDue.toFixed(2))
  const [savingDue, setSavingDue] = useState(false)
  const [dueError, setDueError] = useState('')
  const [dueSaved, setDueSaved] = useState(false)

  // Deposit status
  const [showDeposit, setShowDeposit] = useState(false)
  const [depositDate, setDepositDate] = useState(todayIso())
  const [savingDeposit, setSavingDeposit] = useState(false)
  const [depositError, setDepositError] = useState('')
  const [justPaid, setJustPaid] = useState(false)

  // Remove tenant
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const working = busy || savingDue || savingDeposit
  const parsed = parseMoney(dueText)
  const changed = parsed !== null && parsed !== savedDue
  const kind = savedDue > 0 ? 'due' : 'paid'

  /* Open as a real modal: the browser handles focus, the dark backdrop and Esc */
  useEffect(() => {
    const dlg = ref.current
    if (dlg && !dlg.open) dlg.showModal()
  }, [])

  /* After the deposit is saved the form disappears, so move focus to the updated details */
  useEffect(() => {
    if (justPaid) depositRef.current?.focus()
  }, [justPaid])

  function handleCancel(e) {
    // Esc key
    e.preventDefault()
    if (!working) onClose()
  }

  function handleBackdropClick(e) {
    if (e.target === e.currentTarget && !working) onClose()
  }

  async function handleSaveDue(e) {
    e.preventDefault()
    setDueError('')
    setDueSaved(false)

    if (parsed === null) {
      setDueError('Enter an amount like 8500 or 8,500.50.')
      return
    }

    setSavingDue(true)
    const { data, error: updateError } = await supabase
      .from('tenants')
      .update({ amount_due: parsed })
      .eq('id', tenant.id)
      .is('moved_out_at', null)
      .select('*')
    setSavingDue(false)

    if (updateError) {
      setDueError(`Couldn’t save the amount: ${updateError.message}`)
      return
    }

    // Row Level Security can silently block an update, so check that a row really changed
    if (!data || data.length === 0) {
      setDueError('Nothing was changed. Make sure you are signed in as the owner, then try again.')
      return
    }

    setDueText(Number(data[0].amount_due).toFixed(2))
    setDueSaved(true)
    onUpdated(data[0])
  }

  function openDepositForm() {
    setDepositDate(todayIso())
    setDepositError('')
    setJustPaid(false)
    setShowDeposit(true)
  }

  function closeDepositForm() {
    setShowDeposit(false)
    setDepositError('')
  }

  async function handleSaveDeposit(e) {
    e.preventDefault()
    setDepositError('')

    if (!/^\d{4}-\d{2}-\d{2}$/.test(depositDate)) {
      setDepositError('Pick the date the deposit was paid.')
      return
    }
    if (depositDate > todayIso()) {
      setDepositError('The date can’t be in the future.')
      return
    }

    setSavingDeposit(true)
    const { data, error: updateError } = await supabase
      .from('tenants')
      .update({ deposit_paid: true, deposit_paid_on: depositDate })
      .eq('id', tenant.id)
      .eq('deposit_paid', false)
      .is('moved_out_at', null)
      .select('*')
    setSavingDeposit(false)

    if (updateError) {
      setDepositError(`Couldn’t save the deposit: ${updateError.message}`)
      return
    }

    // Row Level Security can silently block an update, so check that a row really changed
    if (!data || data.length === 0) {
      setDepositError('Nothing was changed. Make sure you are signed in as the owner, then try again.')
      return
    }

    setShowDeposit(false)
    setJustPaid(true)
    onUpdated(data[0])
  }

  async function handleRemove() {
    setBusy(true)
    setError('')

    const { data, error: updateError } = await supabase
      .from('tenants')
      .update({ moved_out_at: todayIso() })
      .eq('id', tenant.id)
      .is('moved_out_at', null)
      .select('id')

    if (updateError) {
      setBusy(false)
      setError(`Couldn’t remove the tenant: ${updateError.message}`)
      return
    }

    if (!data || data.length === 0) {
      setBusy(false)
      setError('Nothing was changed. Make sure you are signed in as the owner, then try again.')
      return
    }

    onRemoved(tenant)
  }

  return (
    <dialog
      ref={ref}
      className="td"
      aria-labelledby="td-title"
      onCancel={handleCancel}
      onClick={handleBackdropClick}
    >
      <div className="td__head">
        <div>
          <p className="td__eyebrow">
            {roomName} <span className="td__chip">Occupied</span>
          </p>
          <h2 className="td__title" id="td-title">
            {tenant.full_name}
          </h2>
        </div>
        <button type="button" className="td__x" onClick={onClose} disabled={working} aria-label="Close">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div className="td__body">
        <section className="td__sec">
          <h3>Amount due</h3>
          <div className={`td__balance td__balance--${kind}`}>
            <p className="td__balance-amount">{peso.format(savedDue)}</p>
            <p className="td__balance-note">
              {savedDue > 0 ? 'Still unpaid by this tenant.' : 'Nothing owed right now.'}
            </p>
          </div>

          <form className="td__due" onSubmit={handleSaveDue} noValidate>
            <label htmlFor="td-due">Set amount due</label>
            <div className="td__due-row">
              <div className="td__money">
                <span aria-hidden="true">₱</span>
                <input
                  id="td-due"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={dueText}
                  onChange={(e) => {
                    setDueText(e.target.value)
                    setDueError('')
                    setDueSaved(false)
                  }}
                  disabled={savingDue || confirming}
                  aria-invalid={dueError ? 'true' : 'false'}
                  aria-describedby="td-due-msg"
                />
              </div>
              <button
                type="submit"
                className="td__btn td__btn--primary"
                disabled={!changed || savingDue || confirming}
              >
                {savingDue ? 'Saving…' : 'Save'}
              </button>
            </div>
            <p
              id="td-due-msg"
              className={dueError ? 'td__due-msg td__due-msg--error' : 'td__due-msg'}
              role={dueError ? 'alert' : 'status'}
            >
              {dueError || (dueSaved ? 'Saved. The dashboard now shows this amount.' : 'Type 0 once the tenant has paid.')}
            </p>
          </form>
        </section>

        <section className="td__sec">
          <h3>Personal info</h3>
          <dl className="td__list">
            <Row label="Full name">{tenant.full_name}</Row>
            <Row label="Phone">
              <a href={`tel:${tenant.phone.replace(/[^\d+]/g, '')}`}>{tenant.phone}</a>
            </Row>
            <Row label="People in the room">{tenant.occupants}</Row>
          </dl>
        </section>

        <section className="td__sec">
          <h3>Stay and billing</h3>
          <dl className="td__list">
            <Row label="Room">{roomName}</Row>
            <Row label="Move-in date">{longDate(tenant.move_in_date)}</Row>
            <Row label="Billing period">
              {longDate(tenant.billing_period_start)} to {longDate(tenant.billing_period_end)}
            </Row>
            <Row label="Due date">{longDate(tenant.due_date)}</Row>
          </dl>
          <RentEditor tenant={tenant} onUpdated={onUpdated} disabled={confirming} />
        </section>

        <section className="td__sec">
          <h3>Deposit</h3>
          <dl className="td__list" ref={depositRef} tabIndex={-1}>
            <Row label="Amount">{peso.format(tenant.deposit_amount)}</Row>
            <Row label="Status">
              <span className={tenant.deposit_paid ? 'td__tag td__tag--ok' : 'td__tag td__tag--warn'}>
                {tenant.deposit_paid ? 'Paid' : 'Not paid'}
              </span>
            </Row>
            {tenant.deposit_paid && (
              <Row label="Date paid">
                {tenant.deposit_paid_on ? longDate(tenant.deposit_paid_on) : 'Date not recorded'}
              </Row>
            )}
          </dl>

          {justPaid && (
            <p className="td__due-msg" role="status">
              Saved. The deposit is marked as paid.
            </p>
          )}

          {!tenant.deposit_paid && !showDeposit && (
            <button
              type="button"
              className="td__btn td__btn--wide"
              onClick={openDepositForm}
              disabled={working || confirming}
            >
              Mark deposit as paid
            </button>
          )}

          {!tenant.deposit_paid && showDeposit && (
            <form className="td__due" onSubmit={handleSaveDeposit} noValidate>
              <label htmlFor="td-dep-date">Date the deposit was paid</label>
              <div className="td__dep-row">
                <input
                  id="td-dep-date"
                  className="td__date"
                  type="date"
                  value={depositDate}
                  max={todayIso()}
                  onChange={(e) => {
                    setDepositDate(e.target.value)
                    setDepositError('')
                  }}
                  disabled={savingDeposit || confirming}
                  aria-invalid={depositError ? 'true' : 'false'}
                  aria-describedby="td-dep-msg"
                  autoFocus
                />
                <button
                  type="submit"
                  className="td__btn td__btn--primary"
                  disabled={savingDeposit || confirming}
                >
                  {savingDeposit ? 'Saving…' : 'Save as paid'}
                </button>
                <button
                  type="button"
                  className="td__btn"
                  onClick={closeDepositForm}
                  disabled={savingDeposit}
                >
                  Cancel
                </button>
              </div>
              <p
                id="td-dep-msg"
                className={depositError ? 'td__due-msg td__due-msg--error' : 'td__due-msg'}
                role={depositError ? 'alert' : 'status'}
              >
                {depositError || 'Pick the day the tenant actually paid the deposit.'}
              </p>
            </form>
          )}
        </section>
      </div>

      {confirming && (
        <div className="td__confirm" role="alert">
          <strong>
            Remove {tenant.full_name} from {roomName}?
          </strong>
          <p>
            They will be marked as moved out today and {roomName} becomes vacant. Their records are
            kept.
          </p>
          {savedDue > 0 && (
            <p className="td__warn">
              Heads up: {tenant.full_name} still owes {peso.format(savedDue)}.
            </p>
          )}
          {error && <p className="td__error">{error}</p>}
        </div>
      )}

      <div className="td__foot">
        {confirming ? (
          <>
            <button
              type="button"
              className="td__btn"
              onClick={() => {
                setConfirming(false)
                setError('')
              }}
              disabled={busy}
              autoFocus
            >
              Keep tenant
            </button>
            <button type="button" className="td__btn td__btn--solid" onClick={handleRemove} disabled={busy}>
              {busy ? 'Removing…' : 'Yes, remove tenant'}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="td__btn td__btn--danger"
              onClick={() => setConfirming(true)}
              disabled={working}
            >
              Remove tenant
            </button>
            <button type="button" className="td__btn" onClick={onClose} disabled={working}>
              Close
            </button>
          </>
        )}
      </div>
    </dialog>
  )
}