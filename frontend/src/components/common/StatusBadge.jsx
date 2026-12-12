const SEVERITY_STYLES = {
  Critical: 'bg-red-50 text-red-700 border-red-200',
  High: 'bg-amber-50 text-amber-700 border-amber-200',
  Moderate: 'bg-blue-50 text-blue-700 border-blue-200',
  Low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
}

const CASE_STATUS_STYLES = {
  Reported: 'bg-red-50 text-red-700 border-red-200',
  'Active Review': 'bg-red-50 text-red-700 border-red-200',
  'Under Assessment': 'bg-amber-50 text-amber-700 border-amber-200',
  Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Closed: 'bg-slate-100 text-slate-700 border-slate-200',
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Limited: 'bg-amber-50 text-amber-700 border-amber-200',
  'High Load': 'bg-red-50 text-red-700 border-red-200',
}

export function SeverityBadge({ severity }) {
  const style = SEVERITY_STYLES[severity] || 'bg-slate-100 text-slate-700 border-slate-200'
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style}`}
    >
      {severity === 'Critical' && (
        <span className="h-1.5 w-1.5 rounded-full bg-red-600 animate-pulse" />
      )}
      {severity}
    </span>
  )
}

export function StatusBadge({ status }) {
  const style = CASE_STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200'
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}
    >
      {status}
    </span>
  )
}
