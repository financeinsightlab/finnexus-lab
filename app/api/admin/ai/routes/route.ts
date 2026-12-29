// app/api/admin/ai/routes/route.ts — AI Task Routing Configuration API

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, isAdmin } from '@/lib/auth-guards';
import { aiRouter } from '@/lib/ai/router';
import { prisma } from '@/lib/prisma';
import { isAIProviderId, isSafeModelName } from '@/lib/ai/provider-catalog';
import { isTrustedBrowserOrigin } from '@/lib/business-request-origin';
import { validateProviderPool } from '@/lib/ai/provider-pool';
import type { AITaskId } from '@/lib/ai/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !isAdmin(user)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    const routes = await aiRouter.getAllRoutes();
    return NextResponse.json({ success: true, routes },{headers:{'Cache-Control':'private, no-store'}});
  } catch (error) {
    console.error('Failed to get routes:', error);
    return NextResponse.json({ error: 'Failed to retrieve routes' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isAdmin(user)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    if(!isTrustedBrowserOrigin(req))return NextResponse.json({error:'Same-site request required.'},{status:403});
    const body = await req.json();
    const { taskKey, primaryProvider, primaryModel, fallbackProvider, fallbackModel, temperature, maxTokens, enabled } = body;
    const providerPool=body.providerPool===undefined?undefined:validateProviderPool(body.providerPool);
    if(providerPool===null) return NextResponse.json({error:'Select distinct approved providers with a model and positive minute/day request caps.'},{status:400});

    if (!['ask-kunwar','company-intelligence','placement','research','learning'].includes(taskKey) || !isAIProviderId(primaryProvider) || !isSafeModelName(primaryModel) || (fallbackProvider && (!isAIProviderId(fallbackProvider) || fallbackProvider === primaryProvider || !isSafeModelName(fallbackModel))) || (typeof temperature !== 'number' || temperature < 0 || temperature > 2) || !Number.isInteger(maxTokens) || maxTokens < 32 || maxTokens > 8192 || typeof enabled !== 'boolean') {
      return NextResponse.json({ error: 'Select valid provider/model pairs, a different fallback provider, and valid request limits.' }, { status: 400 });
    }

    const updated = await aiRouter.updateRoute(taskKey as AITaskId, {
      primaryProvider,
      primaryModel,
      fallbackProvider,
      fallbackModel,
      temperature,
      maxTokens,
      enabled,
      ...(providerPool!==undefined?{providerPool}:{}),
    });

    await prisma.aIAdminAuditLog.create({
      data: {
        adminEmail: user.email || 'staff@kunwaranalytics.in',
        action: 'UPDATE_ROUTE',
        entityType: 'ROUTE',
        entityId: taskKey,
        details: { primaryProvider, primaryModel, fallbackProvider: fallbackProvider??null, fallbackModel: fallbackModel??null, ...(providerPool!==undefined?{providerPool:providerPool.map(p=>({provider:p.provider,model:p.model,requestsPerMinute:p.requestsPerMinute,requestsPerDay:p.requestsPerDay}))}: {}) },
      },
    });

    return NextResponse.json({ success: true, route: updated });
  } catch (error) {
    console.error('Failed to update route:', error);
    return NextResponse.json({ error: 'Failed to update route' }, { status: 500 });
  }
}

