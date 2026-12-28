import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import './css/addtenant.css'

/* Date helpers. Dates are kept as "YYYY-MM-DD" text, the same format
   <input type="date"> and the database use, so time zones never shift them. */
function todayISO() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/* One month after the start, minus one day. Jan 15 -> Feb 14. */
function periodEndFor(startISO) {
  const [y, m, d] = startISO.split('-').map(Number)
  const end = new Date(Date.UTC(y, m, d - 1)) // month m is already "next month" (0-based)
  return end.toISOString().slice(0, 10)
}

const MAX_MONEY = 99999999.99 // the most the database column can hold

const EMPTY = {
  full_name: '',
  phone: '',
  move_in_date: '',
  deposit_amount: '',
  monthly_rent: '',
  deposit_paid: 'not_paid',
  deposit_paid_on: '',
  billing_period_start: '',
  billing_period_end: '',
  due_date: '',
  amount_due: '',
  occupants: '1',
}

function validate(f) {
  const errors = {}
  if (!f.full_name.trim()) errors.full_name = 'Enter the tenant’s full name.'

  const digits = f.phone.replace(/\D/g, '')
  if (!f.phone.trim()) errors.phone = 'Enter a phone number.'
  else if (digits.length < 7 || digits.length > 15 || /[^\d\s()+-]/.test(f.phone))
    errors.phone = 'Use digits only, e.g. 0917 123 4567.'

  if (!f.move_in_date) errors.move_in_date = 'Pick the date the rental started.'

  if (f.deposit_amount === '') errors.deposit_amount = 'Enter the deposit (0 if none).'
  else if (Number(f.deposit_amount) < 0) errors.deposit_amount = 'Deposit can’t be negative.'

  if (f.deposit_paid === 'paid') {
    if (!f.deposit_paid_on) errors.deposit_paid_on = 'Pick the date the deposit was paid.'
    else if (f.deposit_paid_on > todayISO())
      errors.deposit_paid_on = 'The date can’t be in the future.'
  }

  if (!f.billing_period_start) errors.billing_period_start = 'Pick the start date.'
  if (!f.billing_period_end) errors.billing_period_end = 'Pick the end date.'
  else if (f.billing_period_start && f.billing_period_end < f.billing_period_start)
    errors.billing_period_end = 'End date must be on or after the start date.'

  if (!f.due_date) errors.due_date = 'Pick the payment due date.'
  else if (f.billing_period_start && f.due_date < f.billing_period_start)
    errors.due_date = 'Due date can’t be before the billing period starts.'

  const due = Number(f.amount_due)
  if (f.amount_due === '') errors.amount_due = 'Enter the amount due (0 if none).'
  else if (!Number.isFinite(due) || due < 0) errors.amount_due = 'Amount due can’t be negative.'
  else if (due > MAX_MONEY) errors.amount_due = 'That amount is too large.'

  const rent = Number(f.monthly_rent)
  if (!(rent > 0 && rent <= MAX_MONEY))
  errors.monthly_rent = 'Enter the monthly rent.'

  const n = Number(f.occupants)
  if (!Number.isInteger(n) || n < 1 || n > 20) errors.occupants = 'Enter a number from 1 to 20.'

  return errors
}

export default function AddTenantDialog({ room, onClose, onSaved }) {
  const dialogRef = useRef(null)
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  /* Open as a real modal: focus is trapped inside and Esc closes it */
  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  function set(name, value) {
    const next = { ...form, [name]: value }
    const f = form

    /* Helpful defaults: picking the rental start fills in the first
       billing period (one month) if those fields are still empty. */
    if (name === 'move_in_date' && value) {
      if (!f.billing_period_start) next.billing_period_start = value
      if (!f.billing_period_end) next.billing_period_end = periodEndFor(next.billing_period_start)
    }
    if (name === 'billing_period_start' && value && !f.billing_period_end) {
      next.billing_period_end = periodEndFor(value)
    }

    /* Marking the deposit as paid fills in today's date.
       Going back to "Not paid" clears it again. */
    if (name === 'deposit_paid') {
      next.deposit_paid_on = value === 'paid' ? todayISO() : ''
    }
    setForm(next)

    /* Clear the error on every field that just got a value */
    setErrors((e) => {
      const cleared = { ...e }
      for (const key of Object.keys(next)) if (next[key] !== f[key]) delete cleared[key]
      return cleared
    })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaveError('')

    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) {
      dialogRef.current.querySelector('[aria-invalid="true"]')?.focus()
      return
    }

    const isPaid = form.deposit_paid === 'paid'

    setSaving(true)
    const { data, error } = await supabase
      .from('tenants')
      .insert({
        room_number: room.id,
        full_name: form.full_name.trim(),
        phone: form.phone.trim(),
        move_in_date: form.move_in_date,
        deposit_amount: Number(form.deposit_amount),
        monthly_rent: Number(form.monthly_rent),
        deposit_paid: isPaid,
        deposit_paid_on: isPaid ? form.deposit_paid_on : null,
        billing_period_start: form.billing_period_start,
        billing_period_end: form.billing_period_end,
        due_date: form.due_date,
        amount_due: Math.round(Number(form.amount_due) * 100) / 100,
        occupants: Number(form.occupants),
      })
      .select()
      .single()
    setSaving(false)

    if (error) {
      setSaveError(
        error.code === '23505'
          ? `${room.name} already has a tenant.`
          : `Couldn’t save the tenant: ${error.message}`
      )
      return
    }

    onSaved(data)
  }

  /* Shared props for each input: label link, error state, error text link */
  function field(name) {
    return {
      id: `t-${name}`,
      name,
      value: form[name],
      onChange: (e) => set(name, e.target.value),
      'aria-invalid': errors[name] ? 'true' : undefined,
      'aria-describedby': errors[name] ? `t-${name}-err` : undefined,
      disabled: saving,
    }
  }

  function errorText(name) {
    return errors[name] ? (
      <p className="tform__err" id={`t-${name}-err`}>
        {errors[name]}
      </p>
    ) : null
  }

  return (
    <dialog
      ref={dialogRef}
      className="tdialog"
      aria-labelledby="tdialog-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!saving) onClose()
      }}
    >
      <form className="tform" onSubmit={handleSubmit} noValidate>
        <header className="tform__head">
          <div>
            <p className="tform__eyebrow">{room.name}</p>
            <h2 id="tdialog-title" className="tform__title">Add tenant</h2>
          </div>
          <button
            type="button"
            className="tform__close"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
          >
            ×
          </button>
        </header>

        <div className="tform__body">
          {saveError && (
            <div className="tform__alert" role="alert">
              {saveError}
            </div>
          )}

          <fieldset className="tform__group">
            <legend>Tenant</legend>

            <div className="tform__field tform__field--full">
              <label htmlFor="t-full_name">Full name</label>
              <input {...field('full_name')} type="text" autoComplete="off" placeholder="Juan Dela Cruz" />
              {errorText('full_name')}
            </div>

            <div className="tform__field">
              <label htmlFor="t-phone">Phone number</label>
              <input {...field('phone')} type="tel" inputMode="tel" autoComplete="off" placeholder="0917 123 4567" />
              {errorText('phone')}
            </div>

            <div className="tform__field">
              <label htmlFor="t-occupants">Persons in the room</label>
              <input {...field('occupants')} type="number" inputMode="numeric" min="1" max="20" step="1" />
              {errorText('occupants')}
            </div>

            <div className="tform__field">
              <label htmlFor="t-move_in_date">Rental start date</label>
              <input {...field('move_in_date')} type="date" max={todayISO()} />
              {errorText('move_in_date')}
            </div>
          </fieldset>

          <fieldset className="tform__group">
            <legend>Deposit</legend>

            <div className="tform__field">
              <label htmlFor="t-deposit_amount">Deposit amount</label>
              <div className="tform__money">
                <span aria-hidden="true">₱</span>
                <input {...field('deposit_amount')} type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" />
              </div>
              {errorText('deposit_amount')}
            </div>

            <div className="tform__field">
              <span className="tform__label" id="t-deposit_paid-label">Deposit status</span>
              <div className="tform__seg" role="radiogroup" aria-labelledby="t-deposit_paid-label">
                {[
                  ['paid', 'Paid'],
                  ['not_paid', 'Not paid'],
                ].map(([value, label]) => (
                  <label key={value} className="tform__seg-opt">
                    <input
                      type="radio"
                      name="deposit_paid"
                      value={value}
                      checked={form.deposit_paid === value}
                      onChange={() => set('deposit_paid', value)}
                      disabled={saving}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>

            {form.deposit_paid === 'paid' && (
              <div className="tform__field tform__field--full">
                <label htmlFor="t-deposit_paid_on">Date deposit was paid</label>
                <input
                  {...field('deposit_paid_on')}
                  aria-describedby={
                    errors.deposit_paid_on
                      ? 't-deposit_paid_on-err t-deposit_paid_on-hint'
                      : 't-deposit_paid_on-hint'
                  }
                  type="date"
                  max={todayISO()}
                />
                {errorText('deposit_paid_on')}
                <p className="tform__hint" id="t-deposit_paid_on-hint">
                  Filled in with today’s date. Change it if the deposit was paid on another day.
                </p>
              </div>
            )}
          </fieldset>

          <fieldset className="tform__group">
            <legend>First billing</legend>

            <div className="tform__field">
              <label htmlFor="t-monthly_rent">Monthly rent</label>
              <div className="tform__money">
                <span aria-hidden="true">₱</span>
                <input {...field('monthly_rent')} type="number" min="0" step="0.01" />
              </div>
              {errorText('monthly_rent')}
            </div>

            <div className="tform__field">
              <label htmlFor="t-billing_period_start">Billing period start</label>
              <input {...field('billing_period_start')} type="date" />
              {errorText('billing_period_start')}
            </div>

            <div className="tform__field">
              <label htmlFor="t-billing_period_end">Billing period end</label>
              <input {...field('billing_period_end')} type="date" min={form.billing_period_start || undefined} />
              {errorText('billing_period_end')}
            </div>

            <div className="tform__field">
              <label htmlFor="t-due_date">Payment due date</label>
              <input {...field('due_date')} type="date" min={form.billing_period_start || undefined} />
              {errorText('due_date')}
            </div>

            <div className="tform__field">
              <label htmlFor="t-amount_due">Amount due (remaining balance)</label>
              <div className="tform__money">
                <span aria-hidden="true">₱</span>
                <input
                  {...field('amount_due')}
                  aria-describedby={
                    errors.amount_due ? 't-amount_due-err t-amount_due-hint' : 't-amount_due-hint'
                  }
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                />
              </div>
              {errorText('amount_due')}
              <p className="tform__hint" id="t-amount_due-hint">
                What the tenant still owes. Enter 0 if nothing is owed.
              </p>
            </div>
          </fieldset>
        </div>

        <footer className="tform__foot">
          <button type="button" className="tform__btn tform__btn--ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="tform__btn" disabled={saving}>
            {saving ? 'Saving…' : 'Save tenant'}
          </button>
        </footer>
      </form>
    </dialog>
  )
}