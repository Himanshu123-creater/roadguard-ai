import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import EmergencyCharts from '../components/dashboard/EmergencyCharts'
import { ZONE_ANALYTICS } from '../data/demoData'

export default function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <EmergencyCharts />

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Zone-wise Incident Volume & Response Time (Demo)
          </h2>
          <p className="text-xs text-slate-500">
            Simulated corridor comparison of logged incidents and average response minutes
          </p>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={ZONE_ANALYTICS} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="zone" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B1324',
                  border: 'none',
                  borderRadius: '8px',
                  color: '#F8FAFC',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="incidents" name="Incidents (Demo)" fill="#0B1324" radius={[6, 6, 0, 0]} />
              <Bar dataKey="avgMinutes" name="Avg Response (min)" fill="#DC2626" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
