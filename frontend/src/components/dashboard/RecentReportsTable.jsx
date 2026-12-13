import { useState } from 'react'
import {
  Search,
  Filter,
  Clock,
  Cpu,
  Loader2,
  AlertCircle,
  RefreshCw,
  Database,
  Sparkles,
} from 'lucide-react'
import { SeverityBadge, StatusBadge } from '../common/StatusBadge'
import { ACCIDENT_STATUS_OPTIONS } from '../../utils/accidentNormalizer'

const SEVERITIES = ['All', 'Critical', 'High', 'Moderate', 'Low']

export default function RecentReportsTable({
  reports = [],
  title = 'Recent Accident Reports',
  subtitle = 'Incident feed',
  badgeLabel = 'DEMO',
  loading = false,
  error = null,
  onRetry,
  emptyMessage = 'No incident reports match your current filter.',
  maxRows,
  canUpdateStatus = false,
  onStatusChange,
  updatingId = null,
  canRunAssessment = false,
  onRunAssessment,
  assessingId = null,
}) {
  const [query, setQuery] = useState('')
  const [severityFilter, setSeverityFilter] = useState('All')

  const isLiveTable = badgeLabel === 'LIVE DB'

  const filtered = reports.filter((item) => {
    const matchesSeverity = severityFilter === 'All' || item.severity === severityFilter
    const q = query.trim().toLowerCase()
    const matchesQuery =
      !q ||
      String(item.id || '').toLowerCase().includes(q) ||
      String(item.shortId || '').toLowerCase().includes(q) ||
      String(item.location || '').toLowerCase().includes(q) ||
      String(item.zone || '').toLowerCase().includes(q) ||
      String(item.incidentType || '').toLowerCase().includes(q)
    return matchesSeverity && matchesQuery
  })

  const rows = maxRows ? filtered.slice(0, maxRows) : filtered

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
      {/* Table Header & Controls */}
      <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                isLiveTable
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {isLiveTable && <Database className="h-3 w-3" />}
              {badgeLabel}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID, type, or location..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none sm:w-60"
            />
          </div>

          <div className="relative flex items-center">
            <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              aria-label="Filter by severity"
              className="rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-sm font-medium text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              {SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {sev === 'All' ? 'All Severities' : sev}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Loading / Error / Responsive Table */}
      {loading ? (
        <div className="flex items-center justify-center gap-2.5 px-5 py-12 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#0B1324]" />
          <span>Loading accident reports from Supabase...</span>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center gap-3 px-5 py-10 text-center">
          <div className="flex items-center gap-2 text-sm font-medium text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Case ID</th>
                <th className="px-5 py-3">Location &amp; Details</th>
                <th className="px-5 py-3">Severity</th>
                <th className="px-5 py-3">
                  {isLiveTable ? 'Type / Source' : 'AI Confidence'}
                </th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Reported</th>
                {isLiveTable && canRunAssessment && onRunAssessment && (
                  <th className="px-5 py-3 text-right">AI Triage</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={isLiveTable && canRunAssessment && onRunAssessment ? 7 : 6}
                    className="px-5 py-10 text-center text-sm text-slate-500"
                  >
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                rows.map((report) => (
                  <tr key={report.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#0B1324]">
                      {report.shortId || report.id}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{report.location}</p>
                      <p className="text-xs text-slate-500">
                        {report.isLive
                          ? `${report.zone}${report.description ? ` • ${report.description.slice(0, 70)}${report.description.length > 70 ? '…' : ''}` : ''}`
                          : `${report.zone} • ${report.vehiclesInvolved} vehicle(s) • ${report.reportedInjuries} injury(s)`}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <SeverityBadge severity={report.severity} />
                    </td>
                    <td className="px-5 py-3.5">
                      {report.isLive ? (
                        <div className="flex flex-col gap-1">
                          <span className="text-xs font-semibold text-slate-800">
                            {report.incidentType}
                          </span>
                          <span className="w-fit rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-blue-700">
                            {report.submissionSource === 'public' ? 'Public Report' : 'Authenticated'}
                          </span>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
                          <Cpu className="h-3.5 w-3.5 text-blue-600" />
                          {report.aiConfidence}%
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {report.isLive && canUpdateStatus && onStatusChange ? (
                        <div className="flex items-center gap-2">
                          <StatusBadge status={report.status} />
                          <select
                            value={report.statusValue}
                            disabled={updatingId === report.id}
                            onChange={(e) => onStatusChange(report.id, e.target.value)}
                            aria-label={`Change status for case ${report.shortId || report.id}`}
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {ACCIDENT_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          {updatingId === report.id && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500" />
                          )}
                        </div>
                      ) : (
                        <StatusBadge status={report.status} />
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {report.reportedAt}
                      </span>
                    </td>
                    {isLiveTable && canRunAssessment && onRunAssessment && (
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={assessingId !== null}
                          onClick={() => onRunAssessment(report)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#0B1324] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {assessingId === report.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                          )}
                          {assessingId === report.id ? 'Assessing...' : 'Run AI Assessment'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
