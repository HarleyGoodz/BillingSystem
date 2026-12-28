import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import AddTenantDialog from './addtenant.jsx'
import TenantDialog from './tenantdialog.jsx'
import './css/dashboard.css'

/* The login check and the sidebar now live in layout.jsx.
   This file only draws the dashboard content. */

/* 10 rooms for now. Later this list will come from the Supabase "units" table. */
const ROOMS = Array.from({ length: 10 }, (_, i) => ({
  id: i + 1,
  name: `Room ${i + 1}`,
}))

const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })

function shortDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
}

function DoorIcon() {
  return (
    <svg className="room__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M3.5 21h17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="14.5" cy="12.5" r="1.1" fill="currentColor" />
    </svg>
  )
}

function RoomCard({ room, tenant, loading, onAdd, onOpen }) {
  if (tenant) {
    const due = Number(tenant.amount_due ?? 0)
    const overdue = due > 0 && tenant.due_date < new Date().toLocaleDateString('en-CA')

    return (
      <article className={`room room--occupied${overdue ? ' room--overdue' : ''}`}>
        <header className="room__top">
          <h3 className="room__name">{room.name}</h3>
          <span className="room__chip room__chip--occupied">{overdue ? 'Overdue' : 'Occupied'}</span>
        </header>

        <div className="room__tenant">
          <p className="room__tenant-name">
            <button
              type="button"
              className="room__open"
              onClick={() => onOpen(tenant)}
              aria-haspopup="dialog"
              aria-label={`View details for ${tenant.full_name}, ${room.name}`}
            >
              {tenant.full_name}
            </button>
          </p>
          <p className="room__tenant-sub">
            {tenant.phone} · {tenant.occupants} {tenant.occupants === 1 ? 'person' : 'persons'}
          </p>
        </div>

        <dl className="room__facts">
          <div>
            <dt>Period</dt>
            <dd>
              {shortDate(tenant.billing_period_start)} – {shortDate(tenant.billing_period_end)}
            </dd>
          </div>
          <div>
            <dt>Due date</dt>
            <dd>{shortDate(tenant.due_date)}</dd>
          </div>
          <div>
            <div>
              <dt>Monthly rent</dt>
              <dd>{peso.format(tenant.monthly_rent ?? 0)}</dd>
            </div>
            <dt>Amount due</dt>
            <dd className={`room__bal room__bal--${due > 0 ? 'due' : 'paid'}`}>{peso.format(due)}</dd>
          </div>
          <div>
            <dt>Deposit</dt>
            <dd>
              {peso.format(tenant.deposit_amount)}{' '}
              <span className={tenant.deposit_paid ? 'room__tag room__tag--ok' : 'room__tag room__tag--warn'}>
                {tenant.deposit_paid ? 'Paid' : 'Not paid'}
              </span>
            </dd>
          </div>
        </dl>

        <p className="room__more" aria-hidden="true">
          View details
        </p>
      </article>
    )
  }

  return (
    <article className="room">
      <header className="room__top">
        <h3 className="room__name">{room.name}</h3>
        <span className="room__chip">Vacant</span>
      </header>

      <div className="room__empty">
        <DoorIcon />
        <p>No tenant yet</p>
      </div>

      <dl className="room__facts">
        <div>
          <dt>Monthly rent</dt>
          <dd>—</dd>
        </div>
        <div>
          <dt>Amount due</dt>
          <dd>—</dd>
        </div>
      </dl>

      <button type="button" className="room__btn" onClick={() => onAdd(room)} disabled={loading}>
        Add tenant
      </button>
    </article>
  )
}

export default function Dashboard() {
  const [tenants, setTenants] = useState([]) // current tenants only
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [addingTo, setAddingTo] = useState(null) // the room whose form is open
  const [viewing, setViewing] = useState(null) // the tenant whose details are open
  const [toast, setToast] = useState('')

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

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 4000)
    return () => clearTimeout(t)
  }, [toast])

  function handleSaved(tenant) {
    setTenants((list) => [...list, tenant])
    setToast(`${tenant.full_name} was added to ${addingTo.name}.`)
    setAddingTo(null)
  }

  function handleUpdated(updated) {
    setTenants((list) => list.map((t) => (t.id === updated.id ? updated : t)))
    setViewing(updated)
  }

  function handleRemoved(tenant) {
    setTenants((list) => list.filter((t) => t.id !== tenant.id))
    setToast(`${tenant.full_name} was removed from Room ${tenant.room_number}.`)
    setViewing(null)
  }

  const tenantByRoom = new Map(tenants.map((t) => [t.room_number, t]))
  const occupied = tenantByRoom.size
  const vacant = ROOMS.length - occupied

  return (
    <div className="dash">
      <section className="dash__head">
        <div>
          <p className="dash__date">{today}</p>
          <h1 className="dash__title">Rooms</h1>
          <p className="dash__lead">
            {occupied === 0
              ? `All ${ROOMS.length} rooms are vacant. Press “Add tenant” on a room to get started.`
              : `${occupied} of ${ROOMS.length} rooms are occupied. Press a tenant to see details or set the amount due.`}
          </p>
        </div>

        <dl className="dash__stats">
          <div className="stat">
            <dt>Total rooms</dt>
            <dd>{ROOMS.length}</dd>
          </div>
          <div className="stat">
            <dt>Occupied</dt>
            <dd>{loading ? '…' : occupied}</dd>
          </div>
          <div className="stat">
            <dt>Vacant</dt>
            <dd>{loading ? '…' : vacant}</dd>
          </div>
        </dl>
      </section>

      {loadError && (
        <div className="dash__error" role="alert">
          {loadError}
        </div>
      )}

      <section className="rooms" aria-label="Rooms" aria-busy={loading}>
        {ROOMS.map((room) => (
          <RoomCard
            key={room.id}
            room={room}
            tenant={tenantByRoom.get(room.id)}
            loading={loading}
            onAdd={setAddingTo}
            onOpen={setViewing}
          />
        ))}
      </section>

      {addingTo && (
        <AddTenantDialog room={addingTo} onClose={() => setAddingTo(null)} onSaved={handleSaved} />
      )}

      {viewing && (
        <TenantDialog
          roomName={`Room ${viewing.room_number}`}
          tenant={viewing}
          onClose={() => setViewing(null)}
          onUpdated={handleUpdated}
          onRemoved={handleRemoved}
        />
      )}

      <div className="dash__toast" role="status" aria-live="polite">
        {toast && <span>{toast}</span>}
      </div>
    </div>
  )
}