// app/api/admin/ai/kill-switch/route.ts — Global Emergency AI Kill Switch

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, isAdmin } from '@/lib/auth-guards';
import { isPersistedAiKillSwitchActive } from '@/lib/ai/gateway';
import { isTrustedBrowserOrigin } from '@/lib/business-request-origin';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !isAdmin(user)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  return NextResponse.json({ active: await isPersistedAiKillSwitchActive() },{headers:{'Cache-Control':'no-store'}});
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isAdmin(user)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  if(!isTrustedBrowserOrigin(req))return NextResponse.json({error:'Same-site request required.'},{status:403});
  try {
    const body = await req.json();
    if(typeof body.active!=='boolean')return NextResponse.json({error:'Expected a boolean active value.'},{status:400});
    const active = body.active;
    await prisma.$transaction(async tx=>{
    await tx.aIControlState.upsert({where:{id:'global'},create:{id:'global',disabled:active},update:{disabled:active}});
    await tx.aIAdminAuditLog.create({
      data: {
        adminEmail: user.email || 'staff@kunwaranalytics.in',
        action: active ? 'ACTIVATE_KILL_SWITCH' : 'DEACTIVATE_KILL_SWITCH',
        entityType: 'CONFIG',
        details: { killSwitchActive: active },
      },
    });
    });
    return NextResponse.json({ success: true, killSwitchActive: await isPersistedAiKillSwitchActive() },{headers:{'Cache-Control':'no-store'}});
  } catch (error) {
    console.error('Failed to toggle kill switch:', error);
    return NextResponse.json({ error: 'Failed to update kill switch' }, { status: 500 });
  }
}

