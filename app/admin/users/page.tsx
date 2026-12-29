import { isPlatformAdminEmail } from "@/lib/admin-constants"
﻿import { prisma } from "@/lib/prisma"
import { countRecentlyActiveUsers, getUserActivity } from "@/lib/admin-login-activity"
import { auth } from "@/auth"
import { redirect } from "next/navigation"
import React from "react"
import HeroBackground from "@/components/ui/HeroBackground"
import type { Metadata } from "next"
import UsersTableClient from "./UsersTableClient"
import { Users as UsersIcon, ShieldCheck, Zap, Search, ChevronLeft, ChevronRight, Wifi } from "lucide-react"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Manage Users | Admin Panel",
  description: "User management and analytics for Kunwar Analytics.",
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; role?: string; status?: string; page?: string }>
}) {
  const session = await auth()
  if (!session?.user) redirect("/auth/signin")
  if (session.user.role !== "ADMIN" && !isPlatformAdminEmail(session.user.email)) redirect("/")

  const params = await searchParams
  const page = Math.max(1, Number(params.page || 1))
  const pageSize = 10
  const skip = (page - 1) * pageSize
  const now = new Date()

  const filters: any = { AND: [] }

  if (params.search) {
    filters.AND.push({
      OR: [
        { email: { contains: params.search, mode: "insensitive" } },
        { name: { contains: params.search, mode: "insensitive" } },
      ],
    })
  }

  if (params.role) {
    filters.AND.push({ role: params.role })
  }

  const where = filters.AND.length ? filters : undefined

  let users: any[] = []
  let totalUsersCount = 0
  let activeUsers = 0
  let proUsers = 0
  let onlineCount: number | null = null
  let activityAvailable = true

  try {
    const [usersData, total, activeSubs, proSubs, activeCount] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize,
        select: {
          id: true, name: true, email: true, role: true,
          subscriptionPlan: true, subscriptionStatus: true, purchasedServices: true,
        },
      }),
      prisma.user.count({ where }),
      prisma.user.count({ where: { subscriptionStatus: "ACTIVE" } }),
      prisma.user.count({ where: { subscriptionPlan: "PRO" } }),
      countRecentlyActiveUsers(now).catch(() => null),
    ])

    // JWT users have no persisted session record. Only the event timestamp
    // is a genuine last login, while recent authenticated page activity is a
    // separate, explicitly approximate signal.
    const activity = await getUserActivity(usersData.map(u => u.id), now).catch(() => {
      activityAvailable = false
      return new Map<string, { lastLogin: Date | null; recentlyActive: boolean }>()
    })
    users = usersData.map(u => ({
      ...u,
      recentlyActive: activity.get(u.id)?.recentlyActive ?? false,
      lastLogin: activity.get(u.id)?.lastLogin ?? null,
      activityAvailable,
    }))
    totalUsersCount = total
    activeUsers = activeSubs
    proUsers = proSubs
    onlineCount = activeCount
  } catch (error) {
    activityAvailable = false
    console.error("Database error in AdminUsersPage:", error instanceof Error ? error.message : "Unknown")
  }

  const totalPages = Math.ceil(totalUsersCount / pageSize)

  const buildUrl = (overrides: Record<string, string>) => {
    const p = new URLSearchParams({
      ...(params.search ? { search: params.search } : {}),
      ...(params.role ? { role: params.role } : {}),
      page: String(page),
      ...overrides,
    })
    return `/admin/users?${p.toString()}`
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="relative overflow-hidden bg-brand-navy rounded-3xl p-8 md:p-10 shadow-xl border border-border-subtle">
        <HeroBackground />
        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <span className="section-label text-teal-400">Access Control</span>
            <h1 className="text-3xl font-extrabold text-content-primary mt-2">User Directory</h1>
            <p className="text-content-secondary text-sm mt-2 max-w-md">
              All members, recorded sign-ins, recent authenticated activity, and subscriptions.
            </p>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-success-muted border border-success/30 rounded-xl shadow-lg backdrop-blur-sm">
            <div className="w-2 h-2 rounded-full bg-success animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            <span className="text-xs font-bold text-success">{onlineCount ?? "Unavailable"} Recently Active</span>
          </div>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Members", value: totalUsersCount, icon: UsersIcon, color: "text-blue-400", bg: "bg-blue-500/10" },
          { label: "Recently Active (15 min)", value: onlineCount ?? "Unavailable", icon: Wifi, color: "text-emerald-400", bg: "bg-emerald-500/10" },
          { label: "Active Subs", value: activeUsers, icon: ShieldCheck, color: "text-purple-400", bg: "bg-purple-500/10" },
          { label: "Pro Tier", value: proUsers, icon: Zap, color: "text-amber-400", bg: "bg-amber-500/10" },
        ].map((stat, i) => (
          <div key={i} className="bg-surface p-5 rounded-2xl border border-border shadow-xl">
            <div className="flex items-center gap-3 mb-2">
              <div className={`p-2 rounded-xl ${stat.bg} ${stat.color}`}>
                <stat.icon className="w-4 h-4" />
              </div>
              <p className="text-[10px] uppercase font-bold text-content-muted tracking-widest">{stat.label}</p>
            </div>
            <p className="text-3xl font-extrabold text-content-primary tracking-tight">{stat.value}</p>
          </div>
        ))}
      </div>

      <p className="text-xs text-content-muted">Recently active = a recorded sign-in or authenticated page activity in the last 15 minutes, not a guarantee that the user is currently online.</p>
      {!activityAvailable && <p role="alert" className="text-sm text-error">Activity records are unavailable. Try refreshing this page.</p>}

      {/* Search & Filters */}
      <form method="GET" action="/admin/users" className="bg-surface p-5 rounded-2xl border border-border shadow-xl">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2 relative group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-content-muted group-focus-within:text-brand transition-colors" />
            <input
              type="text"
              name="search"
              placeholder="Filter by name or email..."
              defaultValue={params.search || ""}
              className="w-full pl-11 pr-4 py-3 bg-surface-muted border border-border rounded-2xl text-sm text-content-primary focus:outline-none focus:border-brand/50 focus:bg-accent transition-all placeholder:text-content-muted"
            />
          </div>
          <select
            name="role"
            defaultValue={params.role || ""}
            className="appearance-none bg-surface-muted border border-border rounded-2xl text-sm px-5 py-3 text-content-secondary outline-none focus:border-brand/50 transition-all cursor-pointer"
          >
            <option value="">All Roles</option>
            <option value="ADMIN">ADMIN</option>
            <option value="ANALYST">ANALYST</option>
            <option value="VIEWER">VIEWER</option>
            <option value="MEMBER">MEMBER</option>
          </select>
          <button type="submit" className="btn-primary">Apply Filter</button>
        </div>
      </form>

      {/* Table */}
      <div className="bg-surface rounded-2xl border border-border overflow-hidden shadow-2xl">
        <UsersTableClient initialUsers={users} />
      </div>

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-2 px-2">
        <p className="text-xs font-bold text-content-muted uppercase tracking-widest">
          Showing <span className="text-content-primary">{Math.min(skip + 1, totalUsersCount)}–{Math.min(page * pageSize, totalUsersCount)}</span> of <span className="text-content-primary">{totalUsersCount}</span> users
        </p>
        <div className="flex items-center gap-2">
          {page > 1 && (
            <Link href={buildUrl({ page: String(page - 1) })} className="flex items-center gap-2 px-4 py-2 bg-surface-muted border border-border rounded-xl text-xs font-bold text-content-secondary hover:text-content-primary transition-all">
              <ChevronLeft className="w-4 h-4" /> Previous
            </Link>
          )}
          <div className="flex items-center gap-1 px-4 py-2 bg-brand/10 rounded-xl border border-brand/20">
            <span className="text-xs font-bold text-brand">PAGE {page} / {totalPages || 1}</span>
          </div>
          {page < totalPages && (
            <Link href={buildUrl({ page: String(page + 1) })} className="flex items-center gap-2 px-4 py-2 bg-surface-muted border border-border rounded-xl text-xs font-bold text-content-secondary hover:text-content-primary transition-all">
              Next <ChevronRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}