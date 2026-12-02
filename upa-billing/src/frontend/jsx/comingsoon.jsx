/* Placeholder for pages that are not built yet.
   Styles live in css/layout.css (already loaded by layout.jsx). */
export default function ComingSoon({ title, description }) {
  return (
    <div className="soon">
      <h1 className="soon__title">{title}</h1>
      <p className="soon__lead">{description}</p>

      <div className="soon__card">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14.5 4.5l5 5L9 20H4v-5z" />
          <path d="M12.5 6.5l5 5" />
        </svg>
        <p>This page is still being built.</p>
      </div>
    </div>
  )
}