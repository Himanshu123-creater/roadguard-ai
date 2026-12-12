import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ShieldAlert,
  MapPin,
  Crosshair,
  Upload,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Database,
  LogIn,
} from 'lucide-react'
import { supabase } from '../lib/supabase'

const INCIDENT_TYPES = [
  'Collision',
  'Rollover',
  'Pedestrian Incident',
  'Two-Wheeler Skid',
  'Multi-Vehicle Pileup',
  'Road Hazard / Debris',
  'Other',
]

const SEVERITIES = [
  { value: 'low', label: 'Low — Minor / No Injuries' },
  { value: 'moderate', label: 'Moderate — Traffic Impact / Minor Injuries' },
  { value: 'high', label: 'High — Serious Injuries Suspected' },
  { value: 'critical', label: 'Critical — Life-Threatening / Major Collision' },
]

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export default function PublicReportPage() {
  const [form, setForm] = useState({
    incident_type: 'Collision',
    severity: 'moderate',
    location_name: '',
    latitude: '',
    longitude: '',
    description: '',
    website: '', // Honeypot field
  })
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [locating, setLocating] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [submittedRecord, setSubmittedRecord] = useState(null)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleUseLocation = () => {
    setError(null)
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser. Please enter coordinates manually.')
      return
    }

    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }))
        setLocating(false)
      },
      () => {
        setError('Unable to retrieve your current location. Please enter coordinates manually.')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const handleImageChange = (e) => {
    setError(null)
    const file = e.target.files?.[0]
    if (!file) return

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setError('Please select a valid JPEG, PNG, or WebP image.')
      e.target.value = ''
      return
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setError('Image must be 5 MB or smaller.')
      e.target.value = ''
      return
    }

    if (imagePreview) {
      URL.revokeObjectURL(imagePreview)
    }

    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const clearImage = () => {
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview)
    }
    setImageFile(null)
    setImagePreview(null)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setSubmittedRecord(null)

    const lat = Number(form.latitude)
    const lng = Number(form.longitude)
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setError('Please enter a valid latitude between -90 and 90.')
      return
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setError('Please enter a valid longitude between -180 and 180.')
      return
    }
    if (form.location_name.trim().length < 3) {
      setError('Please provide an accident location (at least 3 characters).')
      return
    }
    if (form.description.trim().length < 10) {
      setError('Please provide a description (at least 10 characters).')
      return
    }

    setSubmitting(true)
    try {
      const payload = new FormData()
      payload.append('incident_type', form.incident_type)
      payload.append('severity', form.severity)
      payload.append('location_name', form.location_name.trim())
      payload.append('latitude', String(lat))
      payload.append('longitude', String(lng))
      payload.append('description', form.description.trim())
      payload.append('website', form.website)
      if (imageFile) {
        payload.append('image', imageFile)
      }

      const { data, error: fnError } = await supabase.functions.invoke('submit-public-accident', {
        body: payload,
      })

      if (fnError) {
        let message = fnError.message || 'Failed to submit accident report.'
        try {
          if (fnError.context) {
            const errBody = await fnError.context.json()
            if (errBody?.error) message = errBody.error
          }
        } catch {
          // Keep default error message
        }
        throw new Error(message)
      }

      setSubmittedRecord(data)
      setForm({
        incident_type: 'Collision',
        severity: 'moderate',
        location_name: '',
        latitude: '',
        longitude: '',
        description: '',
        website: '',
      })
      clearImage()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Public Top Header */}
      <header className="border-b border-slate-800 bg-[#0B1324] text-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-600 text-white shadow-sm">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-wider">ROADGUARD AI</span>
              <span className="block text-[11px] text-slate-400">
                Public Accident Reporting Portal
              </span>
            </div>
          </div>

          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign In
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 space-y-6">
        {/* Live Submission vs Demo Distinction Notice */}
        <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-blue-950">
          <Database className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
          <div className="text-xs sm:text-sm">
            <p className="font-semibold">
              Live Supabase Submission — No Account Required
            </p>
            <p className="mt-0.5 text-blue-900/90">
              Reports submitted here are saved directly to the Supabase <span className="font-mono">accidents</span> table (separate from local DEMO dashboard data). If this is a life-threatening emergency, always contact local emergency services directly.
            </p>
          </div>
        </div>

        {submittedRecord && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div className="space-y-1 text-sm">
                <p className="font-semibold">Accident Report Saved to Supabase</p>
                <p className="text-xs text-emerald-900">
                  Reference ID: <span className="font-mono font-bold">{submittedRecord.id}</span> • Status:{' '}
                  <span className="font-semibold uppercase">{submittedRecord.status}</span>
                </p>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 sm:text-sm">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Public Reporting Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5 sm:p-8"
        >
          <div className="border-b border-slate-100 pb-4">
            <h1 className="text-lg font-semibold text-slate-900">
              Report a Road Accident
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Provide accurate location and incident details so responders can review the report.
            </p>
          </div>

          {/* Honeypot field — hidden from human users */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="website">Website</label>
            <input
              id="website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={handleChange}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="incident_type" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Incident Type *
              </label>
              <select
                id="incident_type"
                name="incident_type"
                value={form.incident_type}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              >
                {INCIDENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="severity" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Estimated Severity *
              </label>
              <select
                id="severity"
                name="severity"
                value={form.severity}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              >
                {SEVERITIES.map((sev) => (
                  <option key={sev.value} value={sev.value}>
                    {sev.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="location_name" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Accident Location / Landmark *
              </label>
              <div className="relative mt-1.5">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="location_name"
                  name="location_name"
                  type="text"
                  required
                  minLength={3}
                  maxLength={300}
                  value={form.location_name}
                  onChange={handleChange}
                  placeholder="e.g., NH-48 Highway, Near Sector 14 Overpass"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="latitude" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Latitude *
              </label>
              <input
                id="latitude"
                name="latitude"
                type="number"
                step="any"
                min="-90"
                max="90"
                required
                value={form.latitude}
                onChange={handleChange}
                placeholder="e.g., 28.6139"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="longitude" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Longitude *
                </label>
                <button
                  type="button"
                  onClick={handleUseLocation}
                  disabled={locating}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-60"
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  {locating ? 'Locating...' : 'Use My Location'}
                </button>
              </div>
              <input
                id="longitude"
                name="longitude"
                type="number"
                step="any"
                min="-180"
                max="180"
                required
                value={form.longitude}
                onChange={handleChange}
                placeholder="e.g., 77.2090"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="description" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Description *
              </label>
              <textarea
                id="description"
                name="description"
                rows={4}
                required
                minLength={10}
                maxLength={2000}
                value={form.description}
                onChange={handleChange}
                placeholder="Describe what happened, number of vehicles, visible hazards, or injuries..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="accident-image" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Accident Photo (Optional — JPEG, PNG, or WebP, max 5 MB)
              </label>
              {!imagePreview ? (
                <label
                  htmlFor="accident-image"
                  className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center transition-colors hover:border-blue-400 hover:bg-slate-100/70"
                >
                  <Upload className="h-6 w-6 text-slate-400" />
                  <span className="mt-2 text-xs font-medium text-slate-700">
                    Click to attach an accident photo
                  </span>
                  <span className="mt-0.5 text-[11px] text-slate-400">
                    Stored in a private Supabase bucket
                  </span>
                  <input
                    id="accident-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    className="sr-only"
                  />
                </label>
              ) : (
                <div className="mt-2 relative inline-block overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <img
                    src={imagePreview}
                    alt="Selected accident preview"
                    className="max-h-48 rounded-lg object-cover"
                  />
                  <button
                    type="button"
                    onClick={clearImage}
                    className="absolute right-3 top-3 rounded-full bg-slate-900/80 p-1 text-white hover:bg-slate-900"
                    aria-label="Remove image"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Submitting Report...' : 'Submit Public Accident Report'}
            </button>
          </div>
        </form>
      </main>
    </div>
  )
}
