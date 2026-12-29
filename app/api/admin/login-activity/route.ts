import { NextResponse } from "next/server"
import { ADMIN_ROLES, authorizeApi } from "@/lib/auth-guards"
import { getLoginActivity } from "@/lib/admin-login-activity"

export const dynamic = "force-dynamic"

export async function GET() {
  const authz = await authorizeApi(ADMIN_ROLES)
  if (!authz.ok) return authz.response
  const activity = await getLoginActivity()
  return NextResponse.json(activity, { status: activity.available ? 200 : 503, headers: { "Cache-Control": "private, no-store" } })
}
