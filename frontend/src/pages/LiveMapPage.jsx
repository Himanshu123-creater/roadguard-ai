import { useState } from 'react'
import { MapPin, Hospital, AlertTriangle, Layers } from 'lucide-react'
import { DEMO_HOSPITALS } from '../data/demoData'
import { SeverityBadge, StatusBadge } from '../components/common/StatusBadge'

const PIN_COLOR = {
  Critical: 'bg-red-600 ring-red-500/30',
  High: 'bg-amber-500 ring-amber-400/30',
  Moderate: 'bg-blue-600 ring-blue-500/30',
  Low: 'bg-emerald-600 ring-emerald-500/30',
}

export default function LiveMapPage({ reports }) {
  const [selectedItem, setSelectedItem] = useState({ type: 'incident', data: reports[0] })
  const [showHospitals, setShowHospitals] = useState(true)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Tactical Incident & Hospital Map (Demo View)
          </h2>
          <p className="text-xs text-slate-500">
            Simulated spatial layout. Click any incident or hospital marker to inspect details.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowHospitals((v) => !v)}
          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
            showHospitals
              ? 'border-blue-200 bg-blue-50 text-blue-700'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          {showHospitals ? 'Hospitals: Visible' : 'Hospitals: Hidden'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Interactive Simulated Map Canvas */}
        <div className="relative h-[440px] overflow-hidden rounded-xl border border-slate-800 bg-[#0B1324] shadow-sm lg:col-span-2">
          {/* Grid background */}
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(to right, #334155 1px, transparent 1px), linear-gradient(to bottom, #334155 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          />

          {/* Simulated highway corridors */}
          <svg className="absolute inset-0 h-full w-full opacity-35" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="M 10 20 Q 45 45 90 30" stroke="#60A5FA" strokeWidth="0.6" fill="none" strokeDasharray="2 1.5" />
            <path d="M 15 80 Q 50 50 85 75" stroke="#60A5FA" strokeWidth="0.6" fill="none" strokeDasharray="2 1.5" />
            <path d="M 48 5 L 52 95" stroke="#94A3B8" strokeWidth="0.5" fill="none" />
          </svg>

          {/* Top-left legend */}
          <div className="absolute left-4 top-4 z-10 flex flex-wrap gap-2 rounded-lg bg-slate-900/90 px-3 py-2 text-[11px] text-slate-200 border border-slate-700/80 backdrop-blur-xs">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-600" /> Critical
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> High
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Moderate
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Hospital
            </span>
          </div>

          {/* Incident Markers */}
          {reports.map((report) => {
            const isSelected =
              selectedItem?.type === 'incident' && selectedItem?.data?.id === report.id
            const pinClass = PIN_COLOR[report.severity] || 'bg-slate-500 ring-slate-400/30'

            return (
              <button
                key={report.id}
                type="button"
                onClick={() => setSelectedItem({ type: 'incident', data: report })}
                style={{ left: `${report.coords.x}%`, top: `${report.coords.y}%` }}
                className={`absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full p-1.5 text-white ring-4 transition-transform hover:scale-110 ${pinClass} ${
                  isSelected ? 'scale-125 ring-white/70' : ''
                }`}
                title={`${report.id} — ${report.location}`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
              </button>
            )
          })}

          {/* Hospital Markers */}
          {showHospitals &&
            DEMO_HOSPITALS.map((hospital) => {
              const isSelected =
                selectedItem?.type === 'hospital' && selectedItem?.data?.id === hospital.id
              return (
                <button
                  key={hospital.id}
                  type="button"
                  onClick={() => setSelectedItem({ type: 'hospital', data: hospital })}
                  style={{ left: `${hospital.coords.x}%`, top: `${hospital.coords.y}%` }}
                  className={`absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-md bg-emerald-600 p-1.5 text-white ring-4 ring-emerald-500/25 transition-transform hover:scale-110 ${
                    isSelected ? 'scale-125 ring-white/70' : ''
                  }`}
                  title={hospital.name}
                >
                  <Hospital className="h-3.5 w-3.5" />
                </button>
              )
            })}
        </div>

        {/* Side Details Panel */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          {selectedItem?.type === 'incident' && selectedItem.data ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="font-mono text-sm font-bold text-[#0B1324]">
                  {selectedItem.data.id}
                </span>
                <SeverityBadge severity={selectedItem.data.severity} />
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Location
                </p>
                <p className="mt-1 flex items-start gap-1.5 text-sm font-medium text-slate-900">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  {selectedItem.data.location}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs">
                <div>
                  <span className="text-slate-500">Status</span>
                  <div className="mt-1">
                    <StatusBadge status={selectedItem.data.status} />
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">AI Confidence</span>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {selectedItem.data.aiConfidence}%
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Vehicles</span>
                  <p className="mt-1 font-semibold text-slate-800">
                    {selectedItem.data.vehiclesInvolved}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Injuries</span>
                  <p className="mt-1 font-semibold text-slate-800">
                    {selectedItem.data.reportedInjuries}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Summary (Demo)
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {selectedItem.data.summary}
                </p>
              </div>
            </div>
          ) : selectedItem?.type === 'hospital' && selectedItem.data ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  {selectedItem.data.level}
                </span>
                <StatusBadge status={selectedItem.data.status} />
              </div>

              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {selectedItem.data.name}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedItem.data.zone} • {selectedItem.data.distanceKm} km (Demo)
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs">
                <div>
                  <span className="text-slate-500">ER Beds Open</span>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {selectedItem.data.erBedsAvailable} / {selectedItem.data.erBedsTotal}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">ICU Beds Open</span>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {selectedItem.data.icuBedsAvailable} / {selectedItem.data.icuBedsTotal}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">Select a marker on the map to view details.</p>
          )}
        </div>
      </div>
    </div>
  )
}
