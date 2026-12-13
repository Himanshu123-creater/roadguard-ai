import { useState } from 'react'
import {
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  AlertTriangle,
  HelpCircle,
  X,
} from 'lucide-react'
import RecentReportsTable from '../components/dashboard/RecentReportsTable'
import { useAuth } from '../context/useAuth'
import { supabase } from '../lib/supabase'

const PRIORITY_BADGE_STYLES = {
  IMMEDIATE_REVIEW: 'bg-red-50 text-red-700 border-red-200',
  URGENT_REVIEW: 'bg-amber-50 text-amber-800 border-amber-200',
  STANDARD_REVIEW: 'bg-blue-50 text-blue-700 border-blue-200',
  INSUFFICIENT_INFO: 'bg-slate-100 text-slate-700 border-slate-300',
}

function mapAssessmentErrorMessage(status, serverMessage) {
  if (status === 401) {
    return 'Your session has expired. Please sign in again to run an AI assessment.'
  }
  if (status === 403) {
    return 'Only authenticated responders and administrators can run AI assessments.'
  }
  if (status === 409) {
    return (
      serverMessage ||
      'This accident was updated while AI was analyzing it. Data has been refreshed—please run a fresh assessment.'
    )
  }
  if (status === 429) {
    return (
      serverMessage ||
      'AI assessment rate limit reached. Please wait a few minutes before requesting another assessment.'
    )
  }
  if (status === 502) {
    return (
      serverMessage ||
      'AI assessment service is temporarily unavailable or returned an invalid response.'
    )
  }
  return serverMessage || 'Unable to run AI assessment.'
}

export default function EmergencyCasesPage({
  liveReports = [],
  liveLoading = false,
  liveError = null,
  onRefreshLive,
  onUpdateStatus,
}) {
  const { role } = useAuth()
  const isAuthorizedStaff = role === 'admin' || role === 'responder'

  const [updatingId, setUpdatingId] = useState(null)
  const [statusMessage, setStatusMessage] = useState(null)
  const [statusError, setStatusError] = useState(null)

  const [assessingId, setAssessingId] = useState(null)
  const [assessmentResult, setAssessmentResult] = useState(null)
  const [assessmentError, setAssessmentError] = useState(null)

  const handleStatusChange = async (accidentId, nextStatus) => {
    if (!isAuthorizedStaff || !onUpdateStatus) return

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

  const handleRunAssessment = async (accident) => {
    if (!isAuthorizedStaff || assessingId !== null || !accident?.id) return

    setAssessingId(accident.id)
    setAssessmentError(null)

    try {
      const { data, error: fnError } = await supabase.functions.invoke(
        'assess-accident-severity',
        {
          body: { accident_id: accident.id },
        }
      )

      if (fnError) {
        const httpStatus = fnError.context?.status
        let serverMessage = null
        try {
          if (fnError.context) {
            const errBody = await fnError.context.json()
            if (errBody?.error) serverMessage = errBody.error
          }
        } catch {
          // Ignore non-JSON error body
        }

        if (httpStatus === 409 && onRefreshLive) {
          onRefreshLive()
        }

        throw new Error(mapAssessmentErrorMessage(httpStatus, serverMessage || fnError.message))
      }

      if (!data?.assessment) {
        throw new Error('AI assessment response was incomplete.')
      }

      setAssessmentResult({
        accidentShortId: accident.shortId || accident.id.slice(0, 8).toUpperCase(),
        accidentLocation: accident.location,
        reused: Boolean(data.reused),
        assessment: data.assessment,
      })
    } catch (err) {
      setAssessmentError(err instanceof Error ? err.message : 'Unable to run AI assessment.')
    } finally {
      setAssessingId(null)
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

  const activeAssessment = assessmentResult?.assessment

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

      {assessmentError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 sm:text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            <span>{assessmentError}</span>
          </div>
          <button
            type="button"
            onClick={() => setAssessmentError(null)}
            className="rounded p-1 text-red-500 hover:bg-red-100"
            aria-label="Dismiss assessment error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* AI Advisory Result Panel */}
      {assessmentResult && activeAssessment && (
        <div className="rounded-xl border border-amber-300 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  AI ADVISORY — NOT HUMAN VERIFIED
                </span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                  Case {assessmentResult.accidentShortId} • v{activeAssessment.version_number}
                </span>
                {assessmentResult.reused && (
                  <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                    Reused (60s cooldown)
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">{assessmentResult.accidentLocation}</p>
            </div>

            <button
              type="button"
              onClick={() => setAssessmentResult(null)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close AI assessment panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Core Triage Metrics */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                AI Severity
              </p>
              <p className="mt-1 text-sm font-bold uppercase text-slate-900">
                {activeAssessment.insufficient_evidence || !activeAssessment.ai_severity
                  ? 'Insufficient Evidence'
                  : activeAssessment.ai_severity}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Priority Tier (Experimental)
              </p>
              <span
                className={`mt-1 inline-block rounded-md border px-2 py-0.5 text-xs font-bold ${
                  PRIORITY_BADGE_STYLES[activeAssessment.priority_tier] ||
                  'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {activeAssessment.priority_tier}
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Confidence
              </p>
              <p className="mt-1 text-sm font-bold uppercase text-slate-900">
                {activeAssessment.confidence}
              </p>
            </div>
          </div>

          {activeAssessment.insufficient_evidence && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Insufficient evidence in the submitted report to assign a reliable severity. Human follow-up is required before classifying severity.
              </span>
            </div>
          )}

          {/* Reasoning Summary */}
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-blue-600" />
              Reasoning Summary
            </p>
            <p className="mt-1 text-sm leading-relaxed text-slate-800">
              {activeAssessment.reasoning_summary}
            </p>
          </div>

          {/* Facts vs Inferences vs Unknown Information */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Reported Facts
              </p>
              {activeAssessment.reported_facts?.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                  {activeAssessment.reported_facts.map((fact, idx) => (
                    <li key={idx}>{fact}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs italic text-slate-500">
                  No explicit facts extracted.
                </p>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                AI Inferences
              </p>
              {activeAssessment.ai_inferences?.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                  {activeAssessment.ai_inferences.map((inf, idx) => (
                    <li key={idx}>{inf}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs italic text-slate-500">
                  No additional inferences generated.
                </p>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                Unknown Information
              </p>
              {activeAssessment.unknown_information?.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                  {activeAssessment.unknown_information.map((unk, idx) => (
                    <li key={idx}>{unk}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs italic text-slate-500">
                  No missing details flagged.
                </p>
              )}
            </div>
          </div>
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
          isAuthorizedStaff
            ? 'Real-time records from Supabase public.accidents • Update status or run AI advisory'
            : 'Real-time records from Supabase public.accidents (read-only for your role)'
        }
        badgeLabel="LIVE DB"
        loading={liveLoading}
        error={liveError}
        onRetry={onRefreshLive}
        emptyMessage={emptyMsg}
        canUpdateStatus={isAuthorizedStaff}
        onStatusChange={handleStatusChange}
        updatingId={updatingId}
        canRunAssessment={isAuthorizedStaff}
        onRunAssessment={handleRunAssessment}
        assessingId={assessingId}
      />
    </div>
  )
}
