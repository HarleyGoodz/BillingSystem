import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import './css/layout.css'

// Skip the login check while designing. Set to true only for local UI work.
// import.meta.env.DEV makes sure this never works on the deployed site.
const PREVIEW_MODE = false && import.meta.env.DEV

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: 'grid' },
  { to: '/meter-readings', label: 'Meter Readings', icon: 'meter' },
  { to: '/billing-run', label: 'Billing Run', icon: 'bill' },
  { to: '/history', label: 'History', icon: 'clock' },
]

function LogoMark() {
  return (
    <svg className="side__logo" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#2b9454" />
      <path d="M8 15.5 16 9l8 6.5V24H8z" fill="#ffffff" />
      <rect x="14" y="17.5" width="4" height="6.5" rx="1" fill="#93d3a6" />
    </svg>
  )
}

function NavIcon({ name }) {
  const common = {
    className: 'side__icon',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  }

  if (name === 'grid') {
    return (
      <svg {...common}>
        <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
      </svg>
    )
  }
  if (name === 'meter') {
    return (
      <svg {...common}>
        <path d="M4 16a8 8 0 1 1 16 0" />
        <path d="M12 16l3.5-4.5" />
        <circle cx="12" cy="16" r="1.4" fill="currentColor" stroke="none" />
        <path d="M4 20h16" />
      </svg>
    )
  }
  if (name === 'bill') {
    return (
      <svg {...common}>
        <path d="M6 3.5h12v17l-3-1.8-3 1.8-3-1.8-3 1.8z" />
        <path d="M9 8h6M9 11.5h6M9 15h3.5" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  )
}

export default function Layout() {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)

  /* Only logged-in users can see pages inside this layout */
  useEffect(() => {
    if (PREVIEW_MODE) {
      setUser({ email: 'preview@example.com', username: 'Preview' })
      setChecking(false)
      return
    }

    let active = true

    async function checkOwner() {
      const { data } = await supabase.auth.getSession()
      if (!active) return
      if (!data.session) {
        navigate('/login', { replace: true })
        return
      }

      /* Signed in, but only the owner may use the system */
      const { data: profile } = await supabase
        .from('profiles')
        .select('username, role')
        .eq('id', data.session.user.id)
        .maybeSingle()
      if (!active) return

      if (profile?.role !== 'owner') {
        await supabase.auth.signOut()
        navigate('/login', { replace: true })
        return
      }

      setUser({ ...data.session.user, username: profile.username })
      setChecking(false)
    }

    checkOwner()

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) navigate('/login', { replace: true })
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [navigate])

  async function handleSignOut() {
    if (!PREVIEW_MODE) await supabase.auth.signOut()
    navigate('/login', { replace: true })
  }

  if (checking) {
    return (
      <div className="shell shell--loading">
        <span className="shell__spinner" aria-hidden="true" />
        <p>Loading…</p>
      </div>
    )
  }

  return (
    <div className="shell">
      <aside className="side">
        <div className="side__brand">
          <LogoMark />
          <div className="side__name">
            <strong>Edralyn's</strong>
            <small>Billing Rental System</small>
          </div>
        </div>

        <nav className="side__nav" aria-label="Main">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => (isActive ? 'side__link is-active' : 'side__link')}
            >
              <NavIcon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="side__foot">
          <span className="side__email" title={user?.email}>
            {user?.username || user?.email}
          </span>
          <button type="button" className="side__signout" onClick={handleSignOut}>
            Sign out
          </button>
        </div>
      </aside>

      <div className="shell__main">
        <Outlet context={{ user }} />
      </div>
    </div>
  )
}