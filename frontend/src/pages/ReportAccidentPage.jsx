import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FilePlus2, AlertTriangle, CheckCircle2, Cpu } from 'lucide-react'

const ZONES = [
  'North Corridor',
  'East Sector',
  'Central District',
  'West Industrial',
  'South Zone',
]

const SEVERITIES = ['Critical', 'High', 'Moderate', 'Low']

export default function ReportAccidentPage({ onAddReport }) {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    location: '',
    zone: 'North Corridor',
    severity: 'High',
    vehiclesInvolved: 2,
    reportedInjuries: 1,
    summary: '',
  })
  const [submittedId, setSubmittedId] = useState(null)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!form.location.trim()) return

    const newId = `RG-${Math.floor(2050 + Math.random() * 900)}`
    const newReport = {
      id: newId,
      location: form.location.trim(),
      zone: form.zone,
      severity: form.severity,
      status: form.severity === 'Critical' ? 'Active Review' : 'Under Assessment',
      vehiclesInvolved: Number(form.vehiclesInvolved) || 1,
      reportedInjuries: Number(form.reportedInjuries) || 0,
      aiConfidence: 92,
      reportedAt: 'Just now',
      timestamp: 'Demo Session',
      nearestHospital: 'Apex Trauma & Medical Center',
      coords: {
        x: Math.floor(20 + Math.random() * 60),
        y: Math.floor(20 + Math.random() * 60),
      },
      summary: form.summary.trim() || 'Simulated incident logged via frontend demo form.',
    }

    onAddReport(newReport)
    setSubmittedId(newId)
    setForm({
      location: '',
      zone: 'North Corridor',
      severity: 'High',
      vehiclesInvolved: 2,
      reportedInjuries: 1,
      summary: '',
    })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Warning / Demo Disclaimer */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div className="text-xs sm:text-sm">
          <p className="font-semibold">Demo Simulation Form — Not Connected to Real Emergency Services</p>
          <p className="mt-0.5 text-amber-800">
            Submitting this form only adds a simulated DEMO record to your local browser session. It does not dispatch ambulances or contact real authorities.
          </p>
        </div>
      </div>

      {submittedId && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5 text-sm">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>
              Demo incident <strong>{submittedId}</strong> added to the local session table.
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            View on Dashboard
          </button>
        </div>
      )}

      {/* Form Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <FilePlus2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Log Simulated Accident Report
              </h2>
              <p className="text-xs text-slate-500">
                Creates a local demo entry for UI testing
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            <Cpu className="h-3.5 w-3.5 text-blue-600" />
            AI Triage Preview
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="location" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Incident Location *
            </label>
            <input
              id="location"
              name="location"
              type="text"
              required
              value={form.location}
              onChange={handleChange}
              placeholder="e.g., NH-48 Highway, Near Exit 14"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="zone" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Corridor / Zone
            </label>
            <select
              id="zone"
              name="zone"
              value={form.zone}
              onChange={handleChange}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              {ZONES.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="severity" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Estimated Severity
            </label>
            <select
              id="severity"
              name="severity"
              value={form.severity}
              onChange={handleChange}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              {SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="vehiclesInvolved" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Vehicles Involved
            </label>
            <input
              id="vehiclesInvolved"
              name="vehiclesInvolved"
              type="number"
              min="1"
              max="20"
              value={form.vehiclesInvolved}
              onChange={handleChange}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reportedInjuries" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Reported Injuries
            </label>
            <input
              id="reportedInjuries"
              name="reportedInjuries"
              type="number"
              min="0"
              max="50"
              value={form.reportedInjuries}
              onChange={handleChange}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="summary" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Incident Notes (Optional)
            </label>
            <textarea
              id="summary"
              name="summary"
              rows={3}
              value={form.summary}
              onChange={handleChange}
              placeholder="Describe road conditions, lane blockage, or visual observations..."
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-red-700"
          >
            Submit Demo Report
          </button>
        </div>
      </form>
    </div>
  )
}
