import { useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { useAuth } from './context/useAuth'
import { useLiveAccidents } from './hooks/useLiveAccidents'
import ProtectedRoute from './components/auth/ProtectedRoute'
import AppLayout from './components/layout/AppLayout'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import PublicReportPage from './pages/PublicReportPage'
import DashboardPage from './pages/DashboardPage'
import ReportAccidentPage from './pages/ReportAccidentPage'
import LiveMapPage from './pages/LiveMapPage'
import EmergencyCasesPage from './pages/EmergencyCasesPage'
import HospitalsPage from './pages/HospitalsPage'
import AnalyticsPage from './pages/AnalyticsPage'
import SettingsPage from './pages/SettingsPage'
import AdminPage from './pages/AdminPage'
import { INITIAL_ACCIDENT_REPORTS } from './data/demoData'

function AppRoutes() {
  const { user, profile } = useAuth()
  const [demoReports, setDemoReports] = useState(INITIAL_ACCIDENT_REPORTS)

  const {
    liveReports,
    loading: liveLoading,
    error: liveError,
    realtimeStatus,
    refresh: refreshLive,
    updateAccidentStatus,
  } = useLiveAccidents(Boolean(user && profile))

  const handleAddDemoReport = (newReport) => {
    setDemoReports((prev) => [newReport, ...prev])
  }

  return (
    <Routes>
      {/* Public routes (no authentication required) */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/report-accident" element={<PublicReportPage />} />

      {/* Protected dashboard routes (require authenticated user + loaded DB profile) */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route
            index
            element={
              <DashboardPage
                liveReports={liveReports}
                liveLoading={liveLoading}
                liveError={liveError}
                realtimeStatus={realtimeStatus}
                onRefreshLive={refreshLive}
              />
            }
          />
          <Route
            path="report"
            element={<ReportAccidentPage onAddReport={handleAddDemoReport} />}
          />
          <Route path="map" element={<LiveMapPage reports={demoReports} />} />
          <Route
            path="cases"
            element={
              <EmergencyCasesPage
                liveReports={liveReports}
                liveLoading={liveLoading}
                liveError={liveError}
                onRefreshLive={refreshLive}
                onUpdateStatus={updateAccidentStatus}
              />
            }
          />
          <Route path="hospitals" element={<HospitalsPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="settings" element={<SettingsPage />} />

          {/* Admin-only route protected at the route level via public.profiles.role */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="admin" element={<AdminPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}
