import { useState } from 'react'
import { Settings, Database, BellRing, Shield } from 'lucide-react'

export default function SettingsPage() {
  const [soundAlerts, setSoundAlerts] = useState(true)
  const [autoRefresh, setAutoRefresh] = useState(false)

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B1324] text-white">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Platform Preferences (Local Demo)
            </h2>
            <p className="text-xs text-slate-500">
              Configure local dashboard behavior for your current browser session
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          <div className="flex items-center justify-between py-3.5">
            <div className="flex items-start gap-3">
              <BellRing className="mt-0.5 h-4 w-4 text-slate-500" />
              <div>
                <p className="text-sm font-medium text-slate-900">Critical Incident Visual Alerts</p>
                <p className="text-xs text-slate-500">
                  Highlight high-severity demo incidents in the command dashboard
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSoundAlerts((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                soundAlerts ? 'bg-blue-600' : 'bg-slate-200'
              }`}
              aria-pressed={soundAlerts}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                  soundAlerts ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between py-3.5">
            <div className="flex items-start gap-3">
              <Shield className="mt-0.5 h-4 w-4 text-slate-500" />
              <div>
                <p className="text-sm font-medium text-slate-900">Simulated Telemetry Stream</p>
                <p className="text-xs text-slate-500">
                  Keep dashboard static using local demo data (no external polling)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                autoRefresh ? 'bg-blue-600' : 'bg-slate-200'
              }`}
              aria-pressed={autoRefresh}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                  autoRefresh ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Backend / Supabase Status Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Backend & Database Connection Status
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              No external backend or Supabase environment variables are connected in this frontend build. All incident records, charts, and hospital capacities are local DEMO data.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
