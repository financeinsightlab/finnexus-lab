// app/api/admin/ai/credentials/[id]/test/route.ts — Live Credential Verification

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, isAdmin } from '@/lib/auth-guards';
import { aiCredentialManager } from '@/lib/ai/credential-manager';
import { prisma } from '@/lib/prisma';
import { aiRouter } from '@/lib/ai/router';
import { isTrustedBrowserOrigin } from '@/lib/business-request-origin';
import { boundedDatasetJSON, DatasetInputError } from '@/lib/business-dataset-vault';
import { isAIProviderId, isSafeModelName } from '@/lib/ai/provider-catalog';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || !isAdmin(user)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  if(!isTrustedBrowserOrigin(req))return NextResponse.json({error:'Same-site request required.'},{status:403});
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: 'Missing credential ID' }, { status: 400 });
  }

  try {
    const value=await boundedDatasetJSON(req,4096);
    if(!value||typeof value!=='object'||Array.isArray(value))return NextResponse.json({error:'Invalid verification payload'},{status:400});
    const payload=value as {model?:string;activateForAsk?:boolean};
    if(payload.activateForAsk!==undefined&&typeof payload.activateForAsk!=='boolean')return NextResponse.json({error:'Invalid activation value'},{status:400});
    const model = payload.model;
    const activateForAsk = payload.activateForAsk === true;
    if ((model !== undefined && !isSafeModelName(model)) || (activateForAsk && !isSafeModelName(model))) {
      return NextResponse.json({success:false,error:'Enter a valid provider model identifier.',latencyMs:0},{status:400});
    }
    const record = await prisma.aIProviderCredential.findUnique({where:{id},select:{provider:{select:{provider:true,enabled:true}}}});
    if (!record || !isAIProviderId(record.provider.provider)) return NextResponse.json({success:false,error:'Unsupported credential provider.',latencyMs:0},{status:404});
    const result = await aiCredentialManager.testCredential(id, model);
    let activated = false;
    if (result.success && activateForAsk && record.provider.enabled && isSafeModelName(model)) {
      // This explicit admin action must not delete or replace any other credential.
      // The selected credential is tested first, then enabled for its selected model.
      const current = await aiRouter.getRoute('ask-kunwar');
      const provider = record.provider.provider;
      const nextFallback = current.primaryProvider !== provider ? current.primaryProvider : current.fallbackProvider;
      const nextFallbackModel = current.primaryProvider !== provider ? current.primaryModel : current.fallbackModel;
      await prisma.$transaction(async (tx) => {
        await tx.aIProviderCredential.update({where:{id},data:{enabled:true,status:'ACTIVE',cooldownUntil:null}});
        const existing=await tx.aITaskRoute.findUnique({where:{taskKey:'ask-kunwar'},select:{config:true}});
        const oldConfig=existing?.config;
        const config={...(oldConfig&&typeof oldConfig==='object'&&!Array.isArray(oldConfig)?oldConfig:{}),preferredCredentialId:id};
        await tx.aITaskRoute.upsert({where:{taskKey:'ask-kunwar'},create:{taskKey:'ask-kunwar',name:current.name,description:current.description,primaryProvider:provider,primaryModel:model,fallbackProvider:nextFallback===provider?null:nextFallback,fallbackModel:nextFallback===provider?null:nextFallbackModel,enabled:true,temperature:current.temperature,maxTokens:current.maxTokens,config},update:{primaryProvider:provider,primaryModel:model,fallbackProvider:nextFallback===provider?null:nextFallback,fallbackModel:nextFallback===provider?null:nextFallbackModel,enabled:true,config}});
      });
      activated = true;
    }

    await prisma.aIAdminAuditLog.create({
      data: {
        adminEmail: user.email || 'staff@kunwaranalytics.in',
        action: 'TEST_CREDENTIAL',
        entityType: 'CREDENTIAL',
        entityId: id,
        details: {
          success: result.success,
          latencyMs: result.latencyMs,
          error: result.error,
          model: typeof model==='string'?model:undefined,
          activated,
        },
      },
    });

    return NextResponse.json({...result,activated}, {
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    });
  } catch (error) {
    if(error instanceof DatasetInputError)return NextResponse.json({success:false,error:error.message,latencyMs:0},{status:error.status});
    console.error('Credential test failed');
    return NextResponse.json({
      success: false,
      latencyMs: 0,
      error: 'Test or activation failed; check server encryption configuration, provider access and route settings.',
    }, { status: 500 });
  }
}

