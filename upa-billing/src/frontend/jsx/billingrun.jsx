import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import './css/billingrun.css'

/* ---- Billing rates: change these numbers if a rate changes ---- */
const ELECTRICITY_RATE = 18 // pesos per kWh
const WATER_RATE_PER_PERSON = 250 // pesos per person. PLACEHOLDER: set the real rate

const MAX_KWH = 99999.99

const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })
const kwhFmt = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 2 })

/* Money is added up in centavos (whole numbers) so decimals never drift */
const money = (cents) => peso.format(cents / 100)

/* "120", "120.5" or "1,200" -> a number. Empty and invalid are told apart. */
function parseKwh(text) {
  const clean = text.replace(/[,\s]/g, '')
  if (clean === '') return { state: 'empty' }
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return { state: 'invalid' }
  const value = Number(clean)
  return value <= MAX_KWH ? { state: 'ok', value } : { state: 'invalid' }
}

const personsText = (n) => `${n} ${n === 1 ? 'person' : 'persons'}`

/* ---------- Pop-up: all total balance of tenants ---------- */
function TotalDialog({ rows, totals, onClose }) {
  const ref = useRef(null)

  useEffect(() => {
    const dlg = ref.current
    if (dlg && !dlg.open) {
      dlg.showModal()
      dlg.querySelector('[data-autofocus]')?.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className="btot"
      aria-labelledby="btot-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="btot__head">
        <div>
          <p className="btot__eyebrow">Billing calculated</p>
          <h2 className="btot__title" id="btot-title">
            All total balance of tenants
          </h2>
        </div>
        <button type="button" className="btot__x" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div className="btot__body">
        <div className="btot__big">
          <p className="btot__amount">{money(totals.grand)}</p>
          <p className="btot__sub">
            Across {rows.length} {rows.length === 1 ? 'tenant' : 'tenants'}
          </p>
        </div>

        <dl className="btot__sum">
          <div>
            <dt>Electricity ({kwhFmt.format(totals.kwh)} kWh)</dt>
            <dd>{money(totals.electricity)}</dd>
          </div>
          <div>
            <dt>Water</dt>
            <dd>{money(totals.water)}</dd>
          </div>
          <div>
            <dt>Remaining balances</dt>
            <dd>{money(totals.remaining)}</dd>
          </div>
        </dl>

        <h3 className="btot__h3">Per tenant</h3>
        <ul className="btot__list">
          {rows.map((r) => (
            <li key={r.tenant.id}>
              <span>
                <b>Room {r.tenant.room_number}</b> · {r.tenant.full_name}
              </span>
              <strong>{money(r.total)}</strong>
            </li>
          ))}
        </ul>

        <p className="btot__note">
          Not saved yet. Each tenant’s amount due on the Dashboard hasn’t changed.
        </p>
      </div>

      <div className="btot__foot">
        <button type="button" className="bill__btn" onClick={onClose} data-autofocus>
          Close
        </button>
      </div>
    </dialog>
  )
}

/* ---------- Page ---------- */
export default function BillingRun() {
  const [tenants, setTenants] = useState([]) // current tenants only
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [typed, setTyped] = useState({}) // tenant id -> the kWh text typed
  const [showErrors, setShowErrors] = useState(false)
  const [calculated, setCalculated] = useState(false)
  const [showTotal, setShowTotal] = useState(false)
  const returnFocus = useRef(null)

  const today = new Date().toLocaleDateString('en-PH', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

  useEffect(() => {
    let active = true
    supabase
      .from('tenants')
      .select('*')
      .is('moved_out_at', null)
      .order('room_number')
      .then(({ data, error }) => {
        if (!active) return
        if (error) setLoadError(`Couldn’t load tenants: ${error.message}`)
        else setTenants(data)
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  /* One row per tenant, recalculated whenever a kWh box changes */
  const rows = useMemo(
    () =>
      tenants.map((t) => {
        const text = typed[t.id] ?? ''
        const parsed = parseKwh(text)
        const ok = parsed.state === 'ok'
        const electricity = ok ? Math.round(parsed.value * ELECTRICITY_RATE * 100) : null
        const water = Math.round(t.occupants * WATER_RATE_PER_PERSON * 100)
        const remaining = Math.round(Number(t.amount_due ?? 0) * 100)
        return {
          tenant: t,
          text,
          state: parsed.state,
          kwh: ok ? parsed.value : null,
          electricity,
          water,
          remaining,
          total: electricity === null ? null : electricity + water + remaining,
        }
      }),
    [tenants, typed]
  )

  const totals = useMemo(
    () => ({
      kwh: Math.round(rows.reduce((s, r) => s + (r.kwh ?? 0), 0) * 100) / 100,
      electricity: rows.reduce((s, r) => s + (r.electricity ?? 0), 0),
      water: rows.reduce((s, r) => s + r.water, 0),
      remaining: rows.reduce((s, r) => s + r.remaining, 0),
      grand: rows.reduce((s, r) => s + (r.total ?? 0), 0),
    }),
    [rows]
  )

  function errorFor(r) {
    if (r.state === 'invalid') return 'Use a number from 0 to 99,999.99, like 120 or 120.5.'
    if (r.state === 'empty' && showErrors) return 'Enter the kWh (0 if none).'
    return ''
  }

  function handleKwhChange(id, value) {
    setTyped((prev) => ({ ...prev, [id]: value }))
    setCalculated(false) // old totals would be out of date, so clear them
  }

  function handleCalculate(e) {
    setShowErrors(true)
    const bad = rows.find((r) => r.state !== 'ok')
    if (bad) {
      document.getElementById(`kwh-${bad.tenant.id}`)?.focus()
      return
    }
    returnFocus.current = e.currentTarget
    setCalculated(true)
    setShowTotal(true)
  }

  function openTotal(e) {
    returnFocus.current = e.currentTarget
    setShowTotal(true)
  }

  function closeTotal() {
    setShowTotal(false)
    setTimeout(() => returnFocus.current?.focus?.(), 0)
  }

  return (
    <div className="bill">
      <section className="bill__head">
        <div>
          <p className="bill__date">{today}</p>
          <h1 className="bill__title">Billing Run</h1>
          <p className="bill__lead">
            Type each room’s electricity use in kWh. The electricity cost updates as you type, and
            water is worked out from the number of persons in the room.
          </p>
        </div>

        <dl className="bill__rates">
          <div className="bill__rate">
            <dt>Electricity</dt>
            <dd>
              {peso.format(ELECTRICITY_RATE)} <span>per kWh</span>
            </dd>
          </div>
          <div className="bill__rate">
            <dt>Water</dt>
            <dd>
              {peso.format(WATER_RATE_PER_PERSON)} <span>per person</span>
            </dd>
          </div>
        </dl>
      </section>

      {loadError && (
        <div className="bill__error" role="alert">
          {loadError}
        </div>
      )}

      {loading && (
        <p className="bill__empty" role="status">
          Loading tenants…
        </p>
      )}

      {!loading && !loadError && rows.length === 0 && (
        <div className="bill__empty">
          <strong>No tenants yet.</strong>
          <p>Add a tenant to a room on the Dashboard, then come back to run the billing.</p>
        </div>
      )}

      {rows.length > 0 && (
        <>
          <div className="bill__card">
            <table className="bill__table">
              <caption className="sr-only">Billing for each tenant</caption>
              <thead>
                <tr>
                  <th scope="col">Room no.</th>
                  <th scope="col">Tenant</th>
                  <th scope="col">kWh used</th>
                  <th scope="col" className="num">Electricity cost</th>
                  <th scope="col" className="num">Water cost</th>
                  <th scope="col" className="num">Remaining balance</th>
                  <th scope="col" className="num">Total balance</th>
                </tr>
              </thead>

              <tbody>
                {rows.map((r) => {
                  const t = r.tenant
                  const err = errorFor(r)
                  return (
                    <tr key={t.id}>
                      <td data-label="Room no.">
                        <div className="bill__val bill__room">{t.room_number}</div>
                      </td>
                      <td data-label="Tenant">
                        <div className="bill__val">{t.full_name}</div>
                      </td>
                      <td data-label="kWh used">
                        <div className="bill__val">
                          <div className="bill__kwh">
                            <input
                              id={`kwh-${t.id}`}
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              placeholder="0"
                              value={r.text}
                              onChange={(e) => handleKwhChange(t.id, e.target.value)}
                              aria-label={`kWh used, Room ${t.room_number}, ${t.full_name}`}
                              aria-invalid={err ? 'true' : undefined}
                              aria-describedby={err ? `kwh-${t.id}-err` : undefined}
                            />
                            <span aria-hidden="true">kWh</span>
                          </div>
                          {err && (
                            <p className="bill__err" id={`kwh-${t.id}-err`}>
                              {err}
                            </p>
                          )}
                        </div>
                      </td>
                      <td data-label="Electricity cost" className="num">
                        <div className="bill__val">
                          {r.electricity === null ? (
                            '—'
                          ) : (
                            <>
                              <strong>{money(r.electricity)}</strong>
                              <small>
                                {kwhFmt.format(r.kwh)} kWh × {peso.format(ELECTRICITY_RATE)}
                              </small>
                            </>
                          )}
                        </div>
                      </td>
                      <td data-label="Water cost" className="num">
                        <div className="bill__val">
                          <strong>{money(r.water)}</strong>
                          <small>
                            {personsText(t.occupants)} × {peso.format(WATER_RATE_PER_PERSON)}
                          </small>
                        </div>
                      </td>
                      <td data-label="Remaining balance" className="num">
                        <div className="bill__val">{money(r.remaining)}</div>
                      </td>
                      <td data-label="Total balance" className="num">
                        <div className="bill__val">
                          {calculated && r.total !== null ? <strong>{money(r.total)}</strong> : '—'}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>

              <tfoot>
                <tr>
                  <th scope="row" colSpan={2}>
                    All tenants
                  </th>
                  <td data-label="kWh used">
                    <div className="bill__val">{kwhFmt.format(totals.kwh)} kWh</div>
                  </td>
                  <td data-label="Electricity cost" className="num">
                    <div className="bill__val">{money(totals.electricity)}</div>
                  </td>
                  <td data-label="Water cost" className="num">
                    <div className="bill__val">{money(totals.water)}</div>
                  </td>
                  <td data-label="Remaining balance" className="num">
                    <div className="bill__val">{money(totals.remaining)}</div>
                  </td>
                  <td data-label="Total balance" className="num">
                    <div className="bill__val">{calculated ? money(totals.grand) : '—'}</div>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="bill__bar">
            <div>
              <p className="bill__bar-label">All total balance of tenants</p>
              <p className="bill__bar-amount">{calculated ? money(totals.grand) : '—'}</p>
              <p className="bill__bar-hint" role="status">
                {calculated
                  ? `Calculated for ${rows.length} ${rows.length === 1 ? 'tenant' : 'tenants'}.`
                  : 'Press Calculate billing to total every tenant’s balance.'}
              </p>
            </div>

            <div className="bill__bar-actions">
              {calculated && (
                <button type="button" className="bill__btn bill__btn--ghost" onClick={openTotal}>
                  View breakdown
                </button>
              )}
              <button type="button" className="bill__btn" onClick={handleCalculate}>
                Calculate billing
              </button>
            </div>
          </div>
        </>
      )}

      {showTotal && <TotalDialog rows={rows} totals={totals} onClose={closeTotal} />}
    </div>
  )
}