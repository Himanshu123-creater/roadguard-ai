import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { ShieldAlert, RefreshCw, LogOut, Loader2 } from 'lucide-react'
import { useAuth } from '../../context/useAuth'

export default function ProtectedRoute({ allowedRoles }) {
  const { user, profile, role, profileError, loading, refreshProfile, signOut } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-slate-700">
        <Loader2 className="h-8 w-8 animate-spin text-[#0B1324]" />
        <p className="mt-3 text-sm font-medium text-slate-600">
          Verifying session &amp; permissions...
        </p>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Never grant access to protected routes if the database profile failed to load
  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-slate-900">
            Unable to Verify User Profile
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {profileError ||
              'Your account profile could not be loaded from the database. Access to protected routes is blocked.'}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={refreshProfile}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1324] px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Route-level role enforcement based strictly on public.profiles.role
  if (allowedRoles && !allowedRoles.includes(role)) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <div className="rounded-xl border border-red-200 bg-white p-6 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Administrator Access Required
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Your current database role (<span className="font-mono font-semibold">{role}</span>) does not have permission to access this route.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#0B1324] px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    )
  }

  return <Outlet />
}
