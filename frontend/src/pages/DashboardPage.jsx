import { Link } from 'react-router-dom'
import {
  FileWarning,
  AlertOctagon,
  Hospital,
  CheckCircle2,
  PlusCircle,
  Database,
  ArrowRight,
  RefreshCw,
} from 'lucide-react'
import StatCard from '../components/dashboard/StatCard'
import EmergencyCharts from '../components/dashboard/EmergencyCharts'
import RecentReportsTable from '../components/dashboard/RecentReportsTable'
import { DEMO_HOSPITALS } from '../data/demoData'
import { useAuth } from '../context/useAuth'

export default function DashboardPage({
  liveReports = [],
  liveLoading = false,
  liveError = null,
  realtimeStatus = 'IDLE',
  onRefreshLive,
}) {
  const { role } = useAuth()

  const totalReports = liveReports.length
  const criticalCount = liveReports.filter((r) => r.severity === 'Critical').length
  const resolvedCount = liveReports.filter(
    (r) => r.status === 'Resolved' || r.status === 'Closed'
  ).length
  const hospitalsCount = DEMO_HOSPITALS.length

  const emptyMsg =
    role === 'citizen'
      ? 'No accident reports found for your account. Note: citizen accounts only see reports they submitted under RLS.'
      : 'No live accident reports found in Supabase yet.'

  return (
    <div className="space-y-6">
      {/* Live Database + Demo Context Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-[#0B1324] p-5 text-white shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-white">
                ROADGUARD AI Operations Overview
              </h2>
              <span className="rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                LIVE SUPABASE ACCIDENTS • {realtimeStatus}
              </span>
              <span className="rounded-full border border-amber-400/30 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                CHARTS &amp; HOSPITALS: DEMO
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-300 sm:text-sm">
              Accident counts and reports below are fetched live from Supabase with Realtime updates. Analytics charts and hospital capacities remain DEMO placeholders.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {onRefreshLive && (
            <button
              type="button"
              onClick={onRefreshLive}
              disabled={liveLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          )}
          <Link
            to="/report"
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700"
          >
            <PlusCircle className="h-4 w-4" />
            Report New Accident
          </Link>
        </div>
      </div>

      {/* 4 Overview KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Accident Reports"
          value={liveLoading ? '—' : totalReports}
          subtitle="Live records from Supabase"
          trend="LIVE DB"
          icon={FileWarning}
          accent="navy"
          delay={0}
        />
        <StatCard
          title="Critical Incidents"
          value={liveLoading ? '—' : criticalCount}
          subtitle="Live critical severity cases"
          trend="LIVE DB"
          icon={AlertOctagon}
          accent="red"
          delay={0.05}
        />
        <StatCard
          title="Hospitals Listed"
          value={hospitalsCount}
          subtitle="Simulated trauma & ER centers"
          trend="DEMO"
          icon={Hospital}
          accent="blue"
          delay={0.1}
        />
        <StatCard
          title="Resolved Cases"
          value={liveLoading ? '—' : resolvedCount}
          subtitle="Resolved or closed in Supabase"
          trend={
            liveLoading
              ? 'Loading'
              : `${Math.round((resolvedCount / Math.max(totalReports, 1)) * 100)}% rate`
          }
          icon={CheckCircle2}
          accent="emerald"
          delay={0.15}
        />
      </div>

      {/* Recharts Emergency Statistics (Demo Visualizations) */}
      <EmergencyCharts />

      {/* Live Recent Accident Reports Table */}
      <div className="space-y-3">
        <RecentReportsTable
          reports={liveReports}
          maxRows={5}
          title="Recent Accident Reports"
          subtitle="Live records from public.accidents (Realtime enabled)"
          badgeLabel="LIVE DB"
          loading={liveLoading}
          error={liveError}
          onRetry={onRefreshLive}
          emptyMessage={emptyMsg}
        />
        <div className="flex justify-end">
          <Link
            to="/cases"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            View all {liveReports.length} live emergency cases
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  )
}
