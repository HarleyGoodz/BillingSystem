import './css/dashboard.css'

/* The login check and the sidebar now live in layout.jsx.
   This file only draws the dashboard content. */

/* 10 rooms for now. Later this list will come from the Supabase "units" table. */
const ROOMS = Array.from({ length: 10 }, (_, i) => ({
  id: i + 1,
  name: `Room ${i + 1}`,
}))

function DoorIcon() {
  return (
    <svg className="room__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M3.5 21h17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="14.5" cy="12.5" r="1.1" fill="currentColor" />
    </svg>
  )
}

function RoomCard({ room }) {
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
          <dt>Balance</dt>
          <dd>—</dd>
        </div>
      </dl>

      <button type="button" className="room__btn" disabled title="Coming soon">
        Add tenant
      </button>
    </article>
  )
}

export default function Dashboard() {
  const today = new Date().toLocaleDateString('en-PH', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

  const occupied = 0
  const vacant = ROOMS.length - occupied

  return (
    <div className="dash">
      <section className="dash__head">
        <div>
          <p className="dash__date">{today}</p>
          <h1 className="dash__title">Rooms</h1>
          <p className="dash__lead">
            All {ROOMS.length} rooms are vacant. Tenants and billing will appear here once added.
          </p>
        </div>

        <dl className="dash__stats">
          <div className="stat">
            <dt>Total rooms</dt>
            <dd>{ROOMS.length}</dd>
          </div>
          <div className="stat">
            <dt>Occupied</dt>
            <dd>{occupied}</dd>
          </div>
          <div className="stat">
            <dt>Vacant</dt>
            <dd>{vacant}</dd>
          </div>
        </dl>
      </section>

      <div className="dash__wip" role="note">
        Work in progress: tenant details, rent and balances are not connected yet.
      </div>

      <section className="rooms" aria-label="Rooms">
        {ROOMS.map((room) => (
          <RoomCard key={room.id} room={room} />
        ))}
      </section>
    </div>
  )
}