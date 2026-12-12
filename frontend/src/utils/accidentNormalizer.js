const SEVERITY_LABELS = {
  low: 'Low',
  moderate: 'Moderate',
  high: 'High',
  critical: 'Critical',
}

export const ACCIDENT_STATUS_OPTIONS = [
  { value: 'reported', label: 'Reported' },
  { value: 'under_assessment', label: 'Under Assessment' },
  { value: 'active_review', label: 'Active Review' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
]

const STATUS_LABELS = {
  reported: 'Reported',
  under_assessment: 'Under Assessment',
  active_review: 'Active Review',
  resolved: 'Resolved',
  closed: 'Closed',
}

export function formatRelativeTime(isoString) {
  if (!isoString) return 'Unknown'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return 'Unknown'

  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  if (diffSec < 60) return 'Just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDays = Math.floor(diffHr / 24)
  return `${diffDays}d ago`
}

export function normalizeSupabaseAccident(row) {
  const lat = Number(row.latitude)
  const lng = Number(row.longitude)
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng)

  const severityKey = String(row.severity || 'moderate').toLowerCase()
  const statusKey = String(row.status || 'reported').toLowerCase()

  return {
    id: row.id,
    shortId: String(row.id || '').slice(0, 8).toUpperCase(),
    isLive: true,
    submissionSource: row.submission_source || 'authenticated',
    incidentType: row.incident_type || 'Incident',
    location:
      row.location_name ||
      (hasCoords ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : 'Location not specified'),
    zone: hasCoords ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : 'Coordinates unavailable',
    description: row.description || '',
    severity: SEVERITY_LABELS[severityKey] || 'Moderate',
    status: STATUS_LABELS[statusKey] || 'Reported',
    statusValue: STATUS_LABELS[statusKey] ? statusKey : 'reported',
    reportedAt: formatRelativeTime(row.created_at || row.incident_time),
    createdAt: row.created_at,
    imagePath: row.image_path || null,
  }
}
