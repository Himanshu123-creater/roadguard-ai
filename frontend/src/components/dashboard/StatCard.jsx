import { motion } from 'framer-motion'

const ACCENT_MAP = {
  navy: {
    iconBg: 'bg-slate-900 text-white',
    badge: 'bg-slate-100 text-slate-700',
  },
  red: {
    iconBg: 'bg-red-600 text-white',
    badge: 'bg-red-50 text-red-700',
  },
  blue: {
    iconBg: 'bg-blue-600 text-white',
    badge: 'bg-blue-50 text-blue-700',
  },
  emerald: {
    iconBg: 'bg-emerald-600 text-white',
    badge: 'bg-emerald-50 text-emerald-700',
  },
}

export default function StatCard({
  title,
  value,
  subtitle,
  trend,
  icon: Icon,
  accent = 'navy',
  delay = 0,
}) {
  const styles = ACCENT_MAP[accent] || ACCENT_MAP.navy

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay }}
      className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs transition-shadow hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {title}
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
        </div>
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-xs ${styles.iconBg}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span className="text-xs text-slate-500">{subtitle}</span>
        {trend && (
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${styles.badge}`}>
            {trend}
          </span>
        )}
      </div>
    </motion.div>
  )
}
