import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import './css/login.css'  

/* Windows of the building illustration: 3 floors x 3 windows */
const WINDOWS = [0, 1, 2].flatMap((row) =>
  [0, 1, 2].map((col) => ({ x: 132 + col * 46, y: 96 + row * 52, lit: (row + col) % 3 === 0 }))
)

function LogoMark() {
  return (
    <svg className="login__logo" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#2b9454" />
      <path d="M8 15.5 16 9l8 6.5V24H8z" fill="#ffffff" />
      <rect x="14" y="17.5" width="4" height="6.5" rx="1" fill="#93d3a6" />
    </svg>
  )
}

function Building() {
  return (
    <svg className="login__art" viewBox="0 0 360 300" aria-hidden="true">
      {/* ground */}
      <ellipse cx="180" cy="272" rx="160" ry="16" fill="#bfe6ca" />
      {/* back building */}
      <rect x="44" y="120" width="70" height="152" rx="6" fill="#93d3a6" />
      <rect x="58" y="138" width="16" height="18" rx="3" fill="#dcf2e2" />
      <rect x="84" y="138" width="16" height="18" rx="3" fill="#dcf2e2" />
      <rect x="58" y="170" width="16" height="18" rx="3" fill="#dcf2e2" />
      <rect x="84" y="170" width="16" height="18" rx="3" fill="#f6fff1" />
      {/* main building */}
      <path d="M112 78 180 44l68 34v194H112z" fill="#ffffff" />
      <path d="M180 44l68 34v194h-68z" fill="#eef8f0" />
      <path d="M104 82 180 40l76 42" fill="none" stroke="#2b9454" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      {WINDOWS.map((w, i) => (
        <rect key={i} x={w.x} y={w.y} width="28" height="30" rx="5" fill={w.lit ? '#ffe9a8' : '#bfe6ca'} />
      ))}
      <rect x="164" y="232" width="32" height="40" rx="5" fill="#2b9454" />
      <circle cx="189" cy="253" r="2.5" fill="#dcf2e2" />
      {/* tree */}
      <rect x="290" y="226" width="8" height="46" rx="3" fill="#1f7643" />
      <circle cx="294" cy="214" r="26" fill="#3fae67" />
      <circle cx="280" cy="226" r="16" fill="#2b9454" />
      {/* receipt card */}
      <g transform="translate(258 92) rotate(8)">
        <rect width="78" height="96" rx="8" fill="#ffffff" stroke="#bfe6ca" strokeWidth="2" />
        <rect x="12" y="14" width="40" height="7" rx="3.5" fill="#2b9454" />
        <rect x="12" y="32" width="54" height="5" rx="2.5" fill="#dcf2e2" />
        <rect x="12" y="44" width="46" height="5" rx="2.5" fill="#dcf2e2" />
        <rect x="12" y="56" width="50" height="5" rx="2.5" fill="#dcf2e2" />
        <path d="M24 78l7 7 14-15" fill="none" stroke="#3fae67" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  )
}

export default function Login() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setNotice('')

    if (!email.trim() || !password) {
      setError('Please enter your email and password.')
      return
    }

    setLoading(true)
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    setLoading(false)

    if (signInError) {
      setError(
        signInError.message === 'Invalid login credentials'
          ? 'Incorrect email or password.'
          : signInError.message
      )
      return
    }

    navigate('/dashboard', { replace: true })
  }

  async function handleForgotPassword() {
    setError('')
    setNotice('')

    if (!email.trim()) {
      setError('Type your email above first, then click "Forgot password?".')
      return
    }

    setLoading(true)
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    setLoading(false)

    if (resetError) setError(resetError.message)
    else setNotice('If that email has an account, a reset link is on its way. Check your inbox.')
  }

  return (
    <main className="login">
      <section className="login__panel" aria-hidden="true">
        <div className="login__brand">
          <LogoMark />
          <span>Edralyn's Billing Rental System</span>
        </div>
        <Building />
        <div className="login__pitch">
          <h2>Rent and utilities, billed on time.</h2>
          <p>Statements, reminders and receipts for every unit, sent automatically each month.</p>
        </div>
      </section>

      <section className="login__side">
        <form className="login__card" onSubmit={handleSubmit} noValidate>
          <div className="login__brand login__brand--mobile">
            <LogoMark />
            <span>Upa Billing</span>
          </div>

          <h1 className="login__title">Welcome back</h1>
          <p className="login__subtitle">Sign in to manage your units and billing.</p>

          {error && (
            <div className="login__alert login__alert--error" role="alert">
              {error}
            </div>
          )}
          {notice && (
            <div className="login__alert login__alert--ok" role="status">
              {notice}
            </div>
          )}

          <div className="login__field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="owner@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="login__field">
            <div className="login__label-row">
              <label htmlFor="login-password">Password</label>
              <button
                type="button"
                className="login__link"
                onClick={handleForgotPassword}
                disabled={loading}
              >
                Forgot password?
              </button>
            </div>
            <div className="login__password">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
              <button
                type="button"
                className="login__toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button type="submit" className="login__submit" disabled={loading}>
            {loading && <span className="login__spinner" aria-hidden="true" />}
            {loading ? 'Please wait…' : 'Sign in'}
          </button>

          <p className="login__footnote">Only the property owner's account can sign in.</p>
        </form>
      </section>
    </main>
  )
}