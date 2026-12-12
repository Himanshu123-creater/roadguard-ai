import { useState } from 'react'
import { Hospital, Search, MapPin, BedDouble } from 'lucide-react'
import { DEMO_HOSPITALS } from '../data/demoData'
import { StatusBadge } from '../components/common/StatusBadge'

export default function HospitalsPage() {
  const [query, setQuery] = useState('')

  const filtered = DEMO_HOSPITALS.filter((h) => {
    const q = query.trim().toLowerCase()
    return (
      !q ||
      h.name.toLowerCase().includes(q) ||
      h.zone.toLowerCase().includes(q) ||
      h.level.toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Trauma & Emergency Hospitals
            </h2>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              DEMO
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Simulated hospital bed availability & trauma level directory
          </p>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search hospital or zone..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none sm:w-64"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((hospital) => {
          const erPct = Math.round((hospital.erBedsAvailable / hospital.erBedsTotal) * 100)
          const icuPct = Math.round((hospital.icuBedsAvailable / hospital.icuBedsTotal) * 100)

          return (
            <div
              key={hospital.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B1324] text-white">
                    <Hospital className="h-5 w-5" />
                  </div>
                  <StatusBadge status={hospital.status} />
                </div>

                <h3 className="mt-4 text-base font-semibold text-slate-900">
                  {hospital.name}
                </h3>
                <p className="mt-1 text-xs font-medium text-blue-600">{hospital.level}</p>

                <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {hospital.zone} • {hospital.distanceKm} km away
                </div>
              </div>

              <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-xs">
                <div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center gap-1.5 font-medium">
                      <BedDouble className="h-3.5 w-3.5 text-slate-400" />
                      ER Beds Available
                    </span>
                    <span className="font-bold text-slate-900">
                      {hospital.erBedsAvailable} / {hospital.erBedsTotal}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${erPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="font-medium">ICU Beds Available</span>
                    <span className="font-bold text-slate-900">
                      {hospital.icuBedsAvailable} / {hospital.icuBedsTotal}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${icuPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
