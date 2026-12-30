// app/api/admin/ai/credentials/[id]/toggle/route.ts — Enable/Disable/Cooldown Credential

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, isAdmin } from '@/lib/auth-guards';
import { prisma } from '@/lib/prisma';
import { aiCredentialManager } from '@/lib/ai/credential-manager';
import { isTrustedBrowserOrigin } from '@/lib/business-request-origin';
import { boundedDatasetJSON, DatasetInputError } from '@/lib/business-dataset-vault';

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
  try {
    const data=await boundedDatasetJSON(req,4096);
    if(!data||typeof data!=='object'||Array.isArray(data))return NextResponse.json({error:'Invalid update payload'},{status:400});
    const {enabled,cooldownSeconds}=data as {enabled?:boolean;cooldownSeconds?:number};
    if((enabled!==undefined&&typeof enabled!=='boolean')||(cooldownSeconds!==undefined&&(!Number.isInteger(cooldownSeconds)||cooldownSeconds<1||cooldownSeconds>86400))||(enabled!==undefined&&cooldownSeconds!==undefined))return NextResponse.json({error:'Choose one valid status or cooldown, max 86400 seconds.'},{status:400});
    if (typeof cooldownSeconds === 'number' && cooldownSeconds > 0) {
      await aiCredentialManager.setCooldown(id, cooldownSeconds);
      return NextResponse.json({ success: true, message: `Cooldown applied for ${cooldownSeconds}s` });
    }

    if (typeof enabled === 'boolean') {
      if (enabled) {
        const record = await prisma.aIProviderCredential.findUnique({where:{id},select:{lastTestedAt:true,lastErrorCode:true,status:true}});
        if (!record?.lastTestedAt || record.lastErrorCode || record.status==='FAILED') return NextResponse.json({error:'Test this credential successfully before enabling it.'},{status:400});
      }
      const updated = await prisma.aIProviderCredential.update({
        where: { id },
        data: {
          enabled,
          status: enabled ? 'ACTIVE' : 'DISABLED',
        },
      });

      await prisma.aIAdminAuditLog.create({
        data: {
          adminEmail: user.email || 'staff@kunwaranalytics.in',
          action: enabled ? 'ENABLE_CREDENTIAL' : 'DISABLE_CREDENTIAL',
          entityType: 'CREDENTIAL',
          entityId: id,
        },
      });

      return NextResponse.json({ success: true, enabled: updated.enabled, status: updated.status });
    }

    return NextResponse.json({ error: 'Invalid update payload' }, { status: 400 });
  } catch (error) {
    if(error instanceof DatasetInputError)return NextResponse.json({error:error.message},{status:error.status});
    console.error('Failed to update credential status');
    return NextResponse.json({ error: 'Failed to update credential' }, { status: 500 });
  }
}

