import { isPlatformAdminEmail } from "@/lib/admin-constants"
import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { getLoginActivity } from "@/lib/admin-login-activity"
import LoginActivity from "@/components/admin/LoginActivity"
import { Users, Eye, Clock, Activity, BarChart3, LogIn } from "lucide-react"
import React from "react"
import LiveAnalyticsClient from "./LiveAnalyticsClient"
import HeroBackground from "@/components/ui/HeroBackground"

export default async function AdminAnalytics() {
  const session = await auth()
  if (!session?.user) redirect("/auth/signin")
  if (session.user.role !== "ADMIN" && !isPlatformAdminEmail(session.user.email)) redirect("/")

  const now = new Date()

  // Core live stats
  const [totalUsers, loginActivity, totalPageViews] = await Promise.all([
    prisma.user.count(),
    getLoginActivity(now),
    prisma.pageView.count(),
  ])

  // Average duration across all page views
  const avgResult = await prisma.pageView.aggregate({ _avg: { durationMs: true } })
  const avgDurationMs = Math.floor(avgResult._avg.durationMs ?? 0)

  // Top pages — optimized using Prisma's groupBy with include for unique sessions
  // First get grouped data
  const topPagesGrouped = await prisma.pageView.groupBy({
    by: ["path"],
    _count: { id: true },
    _sum: { durationMs: true },
    orderBy: { _count: { id: "desc" } },
    take: 10,
  })

  // Get unique session counts for each path in a single query
  // Using a subquery approach with Prisma's findMany with distinct
  const uniqueSessionCounts = await prisma.pageView.groupBy({
    by: ["path", "sessionId"],
    where: {
      path: {
        in: topPagesGrouped.map(g => g.path)
      }
    },
    _count: { id: true },
  })

  // Aggregate unique session counts by path
  const uniqueSessionsByPath = new Map<string, number>()
  uniqueSessionCounts.forEach(item => {
    const current = uniqueSessionsByPath.get(item.path) || 0
    uniqueSessionsByPath.set(item.path, current + 1)
  })

  const topPages = topPagesGrouped.map((g) => ({
    path: g.path,
    views: g._count.id,
    totalDurationMs: g._sum.durationMs ?? 0,
    uniqueSessions: uniqueSessionsByPath.get(g.path) || 0,
  }))

  // Recent page views with user info
  const recentViewsRaw = await prisma.pageView.findMany({
    orderBy: { updatedAt: "desc" },
    take: 50,
  })

  // Define proper type for page view
  type PageViewWithUser = {
    id: string;
    path: string;
    userId: string | null;
    sessionId: string;
    durationMs: number;
    createdAt: Date;
    updatedAt: Date;
    userName?: string | null;
    userEmail?: string | null;
  }

  const userIds = Array.from<string>(new Set(recentViewsRaw.filter((v) => v.userId).map((v) => v.userId as string)))
  const usersMap: Record<string, { name: string | null; email: string | null }> = {}
  if (userIds.length > 0) {
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, email: true },
    })
    users.forEach((u) => { usersMap[u.id] = { name: u.name, email: u.email } })
  }

  const liveViews = recentViewsRaw.map((v) => ({
    id: v.id,
    path: v.path,
    userId: v.userId,
    sessionId: v.sessionId,
    durationMs: v.durationMs,
    createdAt: v.createdAt.toISOString(),
    updatedAt: v.updatedAt.toISOString(),
    userName: v.userId ? (usersMap[v.userId]?.name ?? null) : null,
    userEmail: v.userId ? (usersMap[v.userId]?.email ?? null) : null,
  }))

  // Login events per provider breakdown
  const loginsByProvider = await prisma.loginEvent.groupBy({
    by: ["provider"],
    _count: { id: true },
  })

  // Monthly user signups (last 6 months) - optimized single query
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  
  // Generate date ranges for the last 6 months
  const monthlyRanges = Array.from({ length: 6 }, (_, i) => {
    const monthOffset = 5 - i // Start from 5 months ago to current month
    const start = new Date(now.getFullYear(), now.getMonth() - monthOffset, 1)
    const end = new Date(now.getFullYear(), now.getMonth() - monthOffset + 1, 1)
    return { start, end, monthIndex: start.getMonth() }
  })

  // Single query for user signups by month
  const userSignupsByMonth = await prisma.$queryRaw<Array<{ month: number; count: bigint }>>`
    SELECT
      EXTRACT(MONTH FROM "createdAt") as month,
      COUNT(*) as count
    FROM "User"
    WHERE "createdAt" >= ${monthlyRanges[0].start}
      AND "createdAt" < ${monthlyRanges[5].end}
    GROUP BY EXTRACT(MONTH FROM "createdAt")
  `

  // Single query for login events by month
  const loginsByMonth = await prisma.$queryRaw<Array<{ month: number; count: bigint }>>`
    SELECT
      EXTRACT(MONTH FROM "createdAt") as month,
      COUNT(*) as count
    FROM "LoginEvent"
    WHERE "createdAt" >= ${monthlyRanges[0].start}
      AND "createdAt" < ${monthlyRanges[5].end}
    GROUP BY EXTRACT(MONTH FROM "createdAt")
  `

  // Convert to map for easy lookup
  const signupsMap = new Map<number, number>()
  userSignupsByMonth.forEach(row => {
    signupsMap.set(Number(row.month), Number(row.count))
  })

  const loginsMap = new Map<number, number>()
  loginsByMonth.forEach(row => {
    loginsMap.set(Number(row.month), Number(row.count))
  })

  // Build monthly data array
  const monthlyData: Array<{ month: string; users: number; logins: number }> = monthlyRanges.map(range => ({
    month: monthNames[range.monthIndex],
    users: signupsMap.get(range.monthIndex + 1) || 0, // monthIndex is 0-based, SQL month is 1-based
    logins: loginsMap.get(range.monthIndex + 1) || 0,
  }))

  const stats = [
    { label: "Total Users", value: totalUsers.toLocaleString(), icon: Users, color: "text-info", bg: "bg-info-muted" },
    { label: "Recently Active Members (15 min)", value: loginActivity.activeUsers?.toLocaleString() ?? "Unavailable", icon: Activity, color: "text-success", bg: "bg-success-muted" },
    { label: "Total Logins", value: loginActivity.totalLogins?.toLocaleString() ?? "Unavailable", icon: LogIn, color: "text-accent-violet", bg: "bg-accent-violet-muted" },
    { label: "Page Views", value: totalPageViews.toLocaleString(), icon: Eye, color: "text-warning", bg: "bg-warning-muted" },
    { label: "Avg Time on Page", value: formatDuration(avgDurationMs), icon: Clock, color: "text-accent-violet", bg: "bg-accent-violet-muted" },
  ]

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="relative overflow-hidden bg-surface rounded-2xl p-6 md:p-7 shadow-sm border border-border">
        <HeroBackground />
        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <span className="section-label text-brand">Analytics Hub</span>
            <h1 className="text-3xl font-bold text-content-primary mt-2 leading-tight">Performance Intelligence</h1>
            <p className="text-content-secondary mt-2 max-w-xl">
              Recorded sign-ins, recent authenticated activity, page views and user trends.
            </p>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-success-muted border border-success/30 rounded-xl shadow-lg backdrop-blur-sm">
            <div className="w-2 h-2 rounded-full bg-success animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            <span className="text-xs font-bold text-success">LIVE DATA</span>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {stats.map((stat, i) => (
          <div key={i} className="bg-surface p-5 rounded-2xl border border-border hover:border-brand/50 transition-all group shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className={`p-2 rounded-xl ${stat.bg} ${stat.color} group-hover:scale-110 transition-transform`}>
                <stat.icon className="w-4 h-4" />
              </div>
              <div className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
            </div>
            <p className="text-[10px] font-bold text-content-muted uppercase tracking-widest">{stat.label}</p>
            <h3 className="text-2xl font-bold text-content-primary mt-1 tracking-tight">{stat.value}</h3>
          </div>
        ))}
      </div>

      <LoginActivity initial={loginActivity} />

      {/* Login Breakdown + Monthly Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Chart */}
        <div className="lg:col-span-2 bg-surface rounded-2xl border border-border p-6 shadow-xl">
          <h3 className="text-sm font-bold text-content-primary mb-6 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-brand" /> Monthly Signups & Logins — Last 6 Months
          </h3>
          <div className="space-y-3">
            {monthlyData.map((m, i) => {
              const maxLogins = Math.max(...monthlyData.map((x) => x.logins), 1)
              return (
                <div key={i} className="flex items-center gap-4">
                  <span className="text-[10px] font-bold text-content-muted w-8">{m.month}</span>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max((m.logins / maxLogins) * 100, m.logins > 0 ? 4 : 0)}%` }} />
                      <span className="text-[10px] text-content-muted">{m.logins} logins</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-2 rounded-full bg-blue-500" style={{ width: `${Math.max((m.users / maxLogins) * 100, m.users > 0 ? 4 : 0)}%` }} />
                      <span className="text-[10px] text-content-muted">{m.users} signups</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="flex items-center gap-4 mt-4 pt-4 border-t border-border">
            <div className="flex items-center gap-2"><div className="w-3 h-2 rounded-full bg-primary" /><span className="text-[10px] text-content-muted">Logins</span></div>
            <div className="flex items-center gap-2"><div className="w-3 h-2 rounded-full bg-blue-500" /><span className="text-[10px] text-content-muted">Signups</span></div>
          </div>
        </div>

        {/* Login by Provider */}
        <div className="bg-surface rounded-2xl border border-border p-6 shadow-xl">
          <h3 className="text-sm font-bold text-content-primary mb-6 flex items-center gap-2">
            <LogIn className="w-4 h-4 text-accent-violet" /> Logins by Provider
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-content-primary">Total All Time</span>
              <span className="text-xl font-bold text-accent-violet">{loginActivity.totalLogins?.toLocaleString() ?? "Unavailable"}</span>
            </div>
            <div className="h-px bg-surface-muted" />
            {loginsByProvider.length > 0 ? loginsByProvider.map((g, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${g.provider === "google" ? "bg-blue-400" : g.provider === "credentials" ? "bg-primary" : "bg-slate-400"}`} />
                  <span className="text-xs text-content-secondary capitalize">{g.provider}</span>
                </div>
                <span className="text-sm font-bold text-content-primary">{g._count.id}</span>
              </div>
            )) : (
              <p className="text-xs text-content-muted text-center py-4">Logins will appear here after users sign in.</p>
            )}
          </div>
        </div>
      </div>

      {/* Live Activity */}
      <LiveAnalyticsClient
        initialLive={liveViews}
        topPages={topPages}
        totalViews={totalPageViews}
        activeSessionsCount={loginActivity.activeUsers ?? 0}
        avgDurationMs={avgDurationMs}
      />
    </div>
  )
}

function formatDuration(ms: number) {
  if (ms < 1000) return "<1s"
  const s = Math.floor(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${m}m ${rem.toString().padStart(2, "0")}s`
}