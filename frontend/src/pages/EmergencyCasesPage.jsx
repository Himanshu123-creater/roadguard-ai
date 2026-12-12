import { useState } from 'react'
import { RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react'
import RecentReportsTable from '../components/dashboard/RecentReportsTable'
import { useAuth } from '../context/useAuth'

export default function EmergencyCasesPage({
  liveReports = [],
  liveLoading = false,
  liveError = null,
  onRefreshLive,
  onUpdateStatus,
}) {
  const { role } = useAuth()
  const canUpdateStatus = role === 'admin' || role === 'responder'

  const [updatingId, setUpdatingId] = useState(null)
  const [statusMessage, setStatusMessage] = useState(null)
  const [statusError, setStatusError] = useState(null)

  const handleStatusChange = async (accidentId, nextStatus) => {
    if (!canUpdateStatus || !onUpdateStatus) return

    setUpdatingId(accidentId)
    setStatusMessage(null)
    setStatusError(null)

    try {
      const updated = await onUpdateStatus(accidentId, nextStatus)
      setStatusMessage(`Case ${updated.shortId} status updated to ${updated.status}.`)
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to update accident status.')
    } finally {
      setUpdatingId(null)
    }
  }

  const activeCount = liveReports.filter(
    (r) => r.status !== 'Resolved' && r.status !== 'Closed'
  ).length
  const resolvedCount = liveReports.filter(
    (r) => r.status === 'Resolved' || r.status === 'Closed'
  ).length

  const emptyMsg =
    role === 'citizen'
      ? 'No accident reports found for your account. Citizens can only view reports they submitted under RLS.'
      : 'No live accident reports found in Supabase.'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Live Supabase Emergency Cases
          </h2>
          <p className="text-xs text-slate-500">
            Real-time view of <span className="font-mono">public.accidents</span> scoped by your database role ({role})
          </p>
        </div>

        {onRefreshLive && (
          <button
            type="button"
            onClick={onRefreshLive}
            disabled={liveLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        )}
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 sm:text-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{statusMessage}</span>
        </div>
      )}

      {statusError && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 sm:text-sm">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{statusError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Live Cases
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {liveLoading ? '—' : liveReports.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Active / Reported
          </p>
          <p className="mt-1 text-2xl font-bold text-red-600">
            {liveLoading ? '—' : activeCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Resolved / Closed
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">
            {liveLoading ? '—' : resolvedCount}
          </p>
        </div>
      </div>

      <RecentReportsTable
        reports={liveReports}
        title="All Live Emergency Cases"
        subtitle={
          canUpdateStatus
            ? 'Real-time records from Supabase public.accidents • Use status dropdown to update'
            : 'Real-time records from Supabase public.accidents (read-only for your role)'
        }
        badgeLabel="LIVE DB"
        loading={liveLoading}
        error={liveError}
        onRetry={onRefreshLive}
        emptyMessage={emptyMsg}
        canUpdateStatus={canUpdateStatus}
        onStatusChange={handleStatusChange}
        updatingId={updatingId}
      />
    </div>
  )
}
