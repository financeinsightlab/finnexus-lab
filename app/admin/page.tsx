import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { getLoginActivity } from "@/lib/admin-login-activity"
import LoginActivity from "@/components/admin/LoginActivity"
import {
  FilePlus,
  FileText,
  Users,
  TrendingUp,
  Activity,
  ArrowUpRight,
  Wifi,
  Clock,
  UserPlus,
  LogIn,
  MessageSquare,
} from "lucide-react"
import { getContactInquiries } from "@/lib/contact-inquiries"
import { isPlatformAdminEmail } from "@/lib/admin-constants"
import Link from "next/link"
import React from "react"
import HeroBackground from "@/components/ui/HeroBackground"

export default async function AdminDashboard() {
  const session = await auth()
  if (!session?.user) redirect("/auth/signin")
  if (session.user.role !== "ADMIN" && !isPlatformAdminEmail(session.user.email)) redirect("/admin/cms")

  const now = new Date()
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
  const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)

  const [
    totalUsers,
    newUsersThisWeek,
    newUsersLastWeek,
    loginActivity,
    totalPosts,
    publishedPosts,
    recentUsers,
    recentPosts,
    postsByType,
    totalPageViews,
    inquiryData,
  ] = await Promise.all([
    prisma.user.count().catch(() => 0),
    prisma.user.count({ where: { createdAt: { gte: weekAgo } } }).catch(() => 0),
    prisma.user.count({ where: { createdAt: { gte: twoWeeksAgo, lt: weekAgo } } }).catch(() => 0),
    getLoginActivity(now),
    prisma.post.count().catch(() => 0),
    prisma.post.count({ where: { published: true } }).catch(() => 0),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, email: true, role: true, createdAt: true, subscriptionStatus: true },
    }),
    prisma.post.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, title: true, type: true, published: true, createdAt: true, viewCount: true },
    }),
    prisma.post.groupBy({ by: ["type"], _count: { id: true } }).catch(() => []),
    prisma.pageView.count().catch(() => 0),
    getContactInquiries().catch(() => ({ inquiries: [], stats: { total: 0, unread: 0, replied: 0 } })),
  ])

  const userGrowth = newUsersLastWeek > 0
    ? Math.round(((newUsersThisWeek - newUsersLastWeek) / newUsersLastWeek) * 100)
    : newUsersThisWeek > 0 ? 100 : 0

  const stats = [
    {
      label: "Total Users",
      value: totalUsers.toLocaleString(),
      icon: Users,
      color: "text-blue-400",
      bg: "bg-blue-500/10",
      trend: `+${newUsersThisWeek} this week`,
      trendUp: true,
    },
    {
      label: "Recently Active Members",
      value: loginActivity.activeUsers?.toLocaleString() ?? "Unavailable",
      icon: Wifi,
      color: "text-emerald-400",
      bg: "bg-emerald-500/10",
      trend: "Authenticated activity in last 15 min",
      trendUp: true,
    },
    {
      label: "Total Logins",
      value: loginActivity.totalLogins?.toLocaleString() ?? "Unavailable",
      icon: LogIn,
      color: "text-purple-400",
      bg: "bg-purple-500/10",
      trend: "Recorded successful sign-ins",
      trendUp: true,
    },
    {
      label: "Total Content",
      value: totalPosts.toLocaleString(),
      icon: FileText,
      color: "text-amber-400",
      bg: "bg-amber-500/10",
      trend: `${publishedPosts} published`,
      trendUp: true,
    },
    {
      label: "Page Views",
      value: totalPageViews.toLocaleString(),
      icon: TrendingUp,
      color: "text-pink-400",
      bg: "bg-pink-500/10",
      trend: "All time",
      trendUp: true,
    },
    {
      label: "Inquiries",
      value: inquiryData.stats.total.toLocaleString(),
      icon: MessageSquare,
      color: "text-teal-400",
      bg: "bg-teal-500/10",
      trend: `${inquiryData.stats.unread} unread`,
      trendUp: inquiryData.stats.unread > 0,
    },
  ]

  const typeColors: Record<string, string> = {
    RESEARCH: "text-blue-400 bg-blue-500/10",
    INSIGHT: "text-emerald-400 bg-emerald-500/10",
    CASE_STUDY: "text-purple-400 bg-purple-500/10",
    MEDIA: "text-pink-400 bg-pink-500/10",
    OTHER: "text-content-secondary bg-surface-muted",
  }

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="relative overflow-hidden bg-brand-navy rounded-3xl p-8 md:p-10 shadow-xl border border-white/5">
        <HeroBackground />
        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <span className="section-label text-teal-400">Command Center</span>
            <h1 className="text-4xl font-extrabold text-content-primary mt-2 leading-tight">Administration Overview</h1>
            <p className="text-content-secondary mt-2 max-w-xl">
              Welcome back, <span className="text-content-primary font-semibold">{session.user?.name || "Admin"}</span>. Here's your live platform snapshot.
            </p>
          </div>
          <Link href="/admin/cms/new" className="btn-primary bg-white text-brand-navy hover:bg-gray-100 flex items-center gap-2 group whitespace-nowrap shadow-lg">
            <FilePlus className="w-5 h-5 group-hover:scale-110 transition-transform" />
            Create New Content
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="bg-surface p-6 rounded-2xl border border-border hover:border-brand/50 transition-all group shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <div className={`p-2.5 rounded-xl ${stat.bg} ${stat.color} group-hover:scale-110 transition-transform`}>
                <stat.icon className="w-5 h-5" />
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] uppercase font-bold text-content-muted tracking-widest">Live</span>
              </div>
            </div>
            <p className="text-xs font-bold text-content-muted uppercase tracking-widest">{stat.label}</p>
            <h3 className="text-3xl font-bold text-content-primary mt-1.5 tracking-tight">{stat.value}</h3>
            <p className="text-xs text-content-muted mt-2">{stat.trend}</p>
          </div>
        ))}
      </div>

      <LoginActivity initial={loginActivity} />

      {/* Content Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Content by Type */}
        <div className="bg-surface rounded-2xl border border-border p-6 shadow-xl">
          <h3 className="text-sm font-bold text-content-primary mb-5 flex items-center gap-2">
            <FileText className="w-4 h-4 text-brand" /> Content Breakdown
          </h3>
          <div className="space-y-3">
            {postsByType.map((g) => (
              <div key={g.type} className="flex items-center justify-between">
                <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-lg ${typeColors[g.type] ?? "text-content-secondary bg-surface-muted"}`}>
                  {g.type.replace("_", " ")}
                </span>
                <span className="text-content-primary font-bold text-sm">{(g._count as any).id}</span>
              </div>
            ))}
            {postsByType.length === 0 && (
              <p className="text-content-muted text-sm text-center py-4">No content yet</p>
            )}
          </div>
        </div>

        {/* Recent Signups */}
        <div className="bg-surface rounded-2xl border border-border p-6 shadow-xl">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-bold text-content-primary flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-blue-400" /> Recent Signups
            </h3>
            <Link href="/admin/users" className="text-[10px] text-brand font-bold hover:underline">View all</Link>
          </div>
          <div className="space-y-3">
            {recentUsers.map((u) => (
              <div key={u.id} className="flex items-center gap-3 group">
                <div className="w-8 h-8 rounded-full bg-brand/10 border border-brand/20 flex items-center justify-center text-brand text-xs font-bold flex-shrink-0">
                  {(u.name || u.email || "?")[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-content-primary truncate">{u.name || "Anonymous"}</p>
                  <p className="text-[10px] text-content-muted truncate">{u.email}</p>
                </div>
                <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-md ${u.role === "ADMIN" ? "bg-amber-500/10 text-amber-400" : "bg-surface-muted text-content-muted"}`}>
                  {u.role}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Content */}
        <div className="bg-surface rounded-2xl border border-border p-6 shadow-xl">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-bold text-content-primary flex items-center gap-2">
              <Clock className="w-4 h-4 text-purple-400" /> Recent Content
            </h3>
            <Link href="/admin/cms" className="text-[10px] text-brand font-bold hover:underline">View all</Link>
          </div>
          <div className="space-y-3">
            {recentPosts.map((p) => (
              <Link key={p.id} href={`/admin/cms/edit/${p.id}`} className="block group">
                <div className="flex items-start gap-3">
                  <div className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${p.published ? "bg-emerald-500" : "bg-amber-500"}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-content-primary truncate group-hover:text-brand transition-colors">{p.title}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[9px] text-content-muted font-mono">{p.type}</span>
                      <span className="text-[9px] text-content-muted">· {p.viewCount} views</span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-surface rounded-2xl border border-border p-8 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold text-content-primary">Quick Actions</h3>
          <span className="text-xs text-brand font-semibold">Content Engine v2.0</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Content CMS", href: "/admin/cms", color: "text-blue-400" },
            { label: "AI Control Center", href: "/admin/ai", color: "text-purple-400" },
            { label: "System Health", href: "/admin/system-health", color: "text-emerald-400" },
            { label: "Manage Research", href: "/admin/cms?type=RESEARCH", color: "text-blue-400" },
            { label: "Manage Insights", href: "/admin/cms?type=INSIGHT", color: "text-emerald-400" },
            { label: "Case Studies", href: "/admin/cms?type=CASE_STUDY", color: "text-purple-400" },
            { label: "User Directory", href: "/admin/users", color: "text-amber-400" },
            { label: "Live Analytics", href: "/admin/analytics", color: "text-pink-400" },
            { label: "Contact Inquiries", href: "/admin/messages", color: "text-teal-400" },
            { label: "UPI Payments", href: "/admin/payments", color: "text-emerald-400" },
            { label: "Study Material", href: "/admin/study", color: "text-indigo-400" },
            { label: "New Content", href: "/admin/cms/new", color: "text-brand" },
          ].map((link, i) => (
            <Link
              key={i}
              href={link.href}
              className="flex items-center justify-between p-4 bg-surface-muted hover:bg-accent rounded-xl transition-all group border border-transparent hover:border-border-subtle"
            >
              <span className={`text-sm font-semibold ${link.color} group-hover:text-brand transition-colors`}>{link.label}</span>
              <ArrowUpRight className="w-4 h-4 text-content-muted group-hover:text-brand transition-all" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
