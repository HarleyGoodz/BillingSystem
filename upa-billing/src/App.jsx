import { Routes, Route, Navigate } from 'react-router-dom'
import Login from './frontend/jsx/login.jsx'
import Layout from './frontend/jsx/layout.jsx'
import Dashboard from './frontend/jsx/dashboard.jsx'
import ComingSoon from './frontend/jsx/comingsoon.jsx'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />

      {/* Every page inside Layout gets the sidebar and the login check */}
      <Route element={<Layout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route
          path="/meter-readings"
          element={
            <ComingSoon
              title="Meter Readings"
              description="Enter this month's electricity and water readings for each room. Usage and cost will be calculated automatically."
            />
          }
        />
        <Route
          path="/billing-run"
          element={
            <ComingSoon
              title="Billing Run"
              description="Compute every room's bill, add unpaid balances from last month, and send the statements to tenants."
            />
          }
        />
        <Route
          path="/history"
          element={
            <ComingSoon
              title="History"
              description="Past months' statements, payments and reports, organized by month and by room."
            />
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}