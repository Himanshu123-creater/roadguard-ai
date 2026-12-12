import { ShieldCheck, Users, Hospital, ClipboardList } from 'lucide-react'
import { useAuth } from '../context/useAuth'

export default function AdminPage() {
  const { profile, user } = useAuth()

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">
                Administrator Control Center
              </h2>
              <p className="text-xs text-slate-300">
                Verified via <span className="font-mono">public.profiles.role = &apos;{profile?.role}&apos;</span>
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs">
            <p className="font-semibold text-white">{profile?.full_name}</p>
            <p className="text-slate-400">{user?.email}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[#0B1324]">
            <Users className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-900">
            User Role Governance
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Only administrators can promote citizens to responders or assign hospital staff to verified hospitals under RLS.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[#0B1324]">
            <Hospital className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-900">
            Hospital Verification
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Hospital records remain hidden from general users until an admin updates verification_status to &apos;verified&apos;.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[#0B1324]">
            <ClipboardList className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-900">
            Incident &amp; Response Oversight
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Database-backed admin workflows for managing profiles, hospitals, and emergency responses can be wired here next.
          </p>
        </div>
      </div>
    </div>
  )
}
