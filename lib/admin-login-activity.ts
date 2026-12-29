import { prisma } from "@/lib/prisma"

// Auth.js uses JWT sessions, not persisted Session rows. This is a recent
// authenticated activity estimate, not a claim that a browser is online.
export const RECENT_ACTIVITY_MINUTES = 15

export type LoginActivitySnapshot = {
  available: boolean
  activeUsers: number | null
  totalLogins: number | null
  recent: { id: string; name: string | null; email: string | null; provider: string; createdAt: string }[]
  checkedAt: string
}

export async function countRecentlyActiveUsers(now = new Date()): Promise<number> {
  const since = new Date(now.getTime() - RECENT_ACTIVITY_MINUTES * 60_000)
  // Union distinct identity IDs from indexed times, excluding deleted users.
  // Never infer authentication from a client-provided browser/session ID.
  const [row] = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(*) AS count FROM (
      SELECT "userId" FROM "LoginEvent" WHERE "createdAt" >= ${since}
      UNION
      SELECT "userId" FROM "PageView" WHERE "updatedAt" >= ${since} AND "userId" IS NOT NULL
    ) AS active INNER JOIN "User" u ON u.id = active."userId"
  `
  return Number(row?.count ?? 0)
}

export async function getLoginActivity(now = new Date()): Promise<LoginActivitySnapshot> {
  try {
    const [activeUsers, totalLogins, events] = await Promise.all([
      countRecentlyActiveUsers(now),
      prisma.loginEvent.count(),
      prisma.loginEvent.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 20,
        select: { id: true, userId: true, provider: true, createdAt: true },
      }),
    ])
    const ids = [...new Set(events.map(event => event.userId))]
    const users = ids.length ? await prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, email: true },
    }) : []
    const byId = new Map(users.map(user => [user.id, user]))
    return {
      available: true, activeUsers, totalLogins, checkedAt: now.toISOString(),
      recent: events.map(event => ({
        id: event.id, name: byId.get(event.userId)?.name ?? null,
        email: byId.get(event.userId)?.email ?? null,
        provider: event.provider, createdAt: event.createdAt.toISOString(),
      })),
    }
  } catch {
    return { available: false, activeUsers: null, totalLogins: null, recent: [], checkedAt: now.toISOString() }
  }
}

export async function getUserActivity(userIds: string[], now = new Date()) {
  const since = new Date(now.getTime() - RECENT_ACTIVITY_MINUTES * 60_000)
  if (!userIds.length) return new Map<string, { lastLogin: Date | null; recentlyActive: boolean }>()
  const [logins, views] = await Promise.all([
    prisma.loginEvent.groupBy({ by: ["userId"], where: { userId: { in: userIds } }, _max: { createdAt: true } }),
    prisma.pageView.groupBy({ by: ["userId"], where: { userId: { in: userIds }, updatedAt: { gte: since } }, _max: { updatedAt: true } }),
  ])
  const byLogin = new Map(logins.map(row => [row.userId, row._max.createdAt]))
  const activeViews = new Set(views.map(row => row.userId))
  return new Map<string, { lastLogin: Date | null; recentlyActive: boolean }>(userIds.map(id => {
    const lastLogin = byLogin.get(id) ?? null
    return [id, { lastLogin, recentlyActive: activeViews.has(id) || Boolean(lastLogin && lastLogin >= since) }]
  }))
}
