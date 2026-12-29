"use client"

import { useState } from "react"
import { LogIn, RefreshCw } from "lucide-react"
import type { LoginActivitySnapshot } from "@/lib/admin-login-activity"

function localTime(value: string) {
  // Stable across server/initial client render, reflects the user's IST clock.
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(value)) + " IST"
}

export default function LoginActivity({ initial }: { initial: LoginActivitySnapshot }) {
  const [activity, setActivity] = useState(initial)
  const [refreshing, setRefreshing] = useState(false)
  const [failed, setFailed] = useState(!initial.available)
  async function refresh() {
    setRefreshing(true)
    try {
      const response = await fetch("/api/admin/login-activity", { cache: "no-store" })
      if (!response.ok) throw new Error("Activity unavailable")
      const snapshot: LoginActivitySnapshot = await response.json()
      setActivity(snapshot)
      setFailed(false)
    } catch {
      setFailed(true)
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <section className="bg-surface rounded-2xl border border-border p-5 sm:p-6 shadow-sm" aria-label="Recent sign-ins">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-bold text-content-primary flex items-center gap-2"><LogIn size={18} className="text-brand" /> Recent Sign-ins</h2>
          <p className="text-xs text-content-muted mt-1">Successful recorded login events, not new account registrations.</p>
        </div>
        <button type="button" onClick={refresh} disabled={refreshing} className="flex items-center gap-2 rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm font-semibold text-content-primary hover:bg-accent disabled:opacity-50">
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} /> Refresh sign-ins
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <div className="rounded-xl bg-surface-muted p-4"><p className="text-xs text-content-muted">Recently active members (15 min)</p><p className="text-2xl font-bold text-content-primary">{activity.activeUsers?.toLocaleString() ?? "Unavailable"}</p></div>
        <div className="rounded-xl bg-surface-muted p-4"><p className="text-xs text-content-muted">Recorded sign-ins (all time)</p><p className="text-2xl font-bold text-content-primary">{activity.totalLogins?.toLocaleString() ?? "Unavailable"}</p></div>
      </div>
      <p className="text-xs text-content-muted mb-4">Recent activity is estimated from successful sign-ins and authenticated page activity during the last 15 minutes, not live browser presence. Last checked: {localTime(activity.checkedAt)}.</p>
      {failed && <p role="alert" className="text-sm text-error mb-4">Sign-in records could not be refreshed. Any shown results are from the last successful check.</p>}
      {activity.available && activity.recent.length === 0 && <p className="text-sm text-content-muted py-4">No sign-ins have been recorded yet.</p>}
      {activity.recent.length > 0 && (
        <div tabIndex={0} role="region" aria-label="Sign-in history" className="overflow-x-auto ui-scroll-region">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="bg-surface-muted text-content-secondary"><tr><th className="p-3" scope="col">Member</th><th className="p-3" scope="col">Provider</th><th className="p-3" scope="col">Signed in (IST)</th></tr></thead>
            <tbody>{activity.recent.map(event => (
              <tr key={event.id} className="border-t border-border-subtle">
                <td className="p-3 break-all"><p className="font-semibold text-content-primary">{event.name || event.email || "Account unavailable"}</p>{event.name && event.email && <p className="text-xs text-content-muted">{event.email}</p>}</td>
                <td className="p-3 text-content-secondary capitalize">{event.provider}</td>
                <td className="p-3 whitespace-nowrap text-content-secondary"><time dateTime={event.createdAt}>{localTime(event.createdAt)}</time></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  )
}
