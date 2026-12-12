import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Menu, PlusCircle, Bell, ShieldCheck, LogOut } from 'lucide-react'
import { useAuth } from '../../context/useAuth'

const ROUTE_TITLES = {
  '/': 'Command Dashboard',
  '/report': 'Report New Accident',
  '/map': 'Live Incident Map (Demo)',
  '/cases': 'Emergency Cases',
  '/hospitals': 'Hospitals Directory',
  '/analytics': 'Emergency Analytics',
  '/settings': 'Platform Settings',
  '/admin': 'Admin Panel',
}

function getInitials(name) {
  if (!name) return 'U'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export default function Topbar({ onOpenSidebar }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { profile, role, signOut } = useAuth()
  const pageTitle = ROUTE_TITLES[pathname] || 'ROADGUARD AI'

  const handleSignOut = async () => {
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch {
      // Auth state listener will handle session cleanup if needed
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
      {/* Left: Mobile menu button + Project & Page title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="hidden text-xs font-bold uppercase tracking-wider text-[#0B1324] sm:inline">
              ROADGUARD AI
            </span>
            <span className="hidden text-slate-300 sm:inline">/</span>
            <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
              {pageTitle}
            </h1>
          </div>
        </div>
      </div>

      {/* Right: Demo badge, Quick Action button, Notifications, Profile & Sign Out */}
      <div className="flex items-center gap-2 sm:gap-3">
        <span className="hidden items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 md:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          DEMO DATA
        </span>

        <Link
          to="/report"
          className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-red-700 sm:px-3.5 sm:text-sm"
        >
          <PlusCircle className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">Report New Accident</span>
          <span className="sm:hidden">Report</span>
        </Link>

        <button
          type="button"
          className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          aria-label="Demo notifications"
          title="Simulated alerts"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-600 ring-2 ring-white" />
        </button>

        <div className="flex items-center gap-2.5 border-l border-slate-200 pl-2 sm:pl-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B1324] text-xs font-bold text-white">
            {getInitials(profile?.full_name)}
          </div>
          <div className="hidden text-left md:block">
            <p className="text-xs font-semibold text-slate-900 leading-none">
              {profile?.full_name || 'Authenticated User'}
            </p>
            <p className="mt-1 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-slate-500 leading-none">
              <ShieldCheck className="h-3 w-3 text-emerald-600" />
              {role || 'unknown'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-red-600"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  )
}
