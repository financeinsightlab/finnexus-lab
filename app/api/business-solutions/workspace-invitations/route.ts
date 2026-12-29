import {NextResponse} from 'next/server';
import {createHash,randomBytes} from 'node:crypto';
import {Prisma} from '@prisma/client';
import {z} from 'zod';
import {authorizeApi} from '@/lib/auth-guards';
import {prisma} from '@/lib/prisma';
import {isTrustedBrowserOrigin} from '@/lib/business-request-origin';
import {teamAccess} from '@/lib/business-report-history';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const digest=(token:string)=>createHash('sha256').update(token).digest('hex');
const id=z.string().min(1).max(80);
const input=z.discriminatedUnion('action',[
 z.object({action:z.literal('create'),orgId:id,email:z.string().trim().email().max(254)}).strict(),
 z.object({action:z.literal('redeem'),token:z.string().regex(/^[a-f0-9]{64}$/)}).strict(),
 z.object({action:z.literal('revoke'),orgId:id,invitationId:id}).strict()
]);
export async function GET(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;
 const orgId=new URL(req.url).searchParams.get('org');if(!orgId||orgId.length>80)return json({error:'Invalid workspace.'},400);
 try{const member=await prisma.membership.findUnique({where:{userId_orgId:{userId:auth.user.id,orgId}},select:{role:true}});if(!teamAccess(member?.role,true))return json({error:'Workspace owner/admin required.'},403);
 const invites=await prisma.businessWorkspaceInvitation.findMany({where:{orgId},select:{id:true,recipientEmail:true,createdAt:true,expiresAt:true,redeemedAt:true,revokedAt:true},orderBy:{createdAt:'desc'},take:30});return json({invites});}
 catch{return json({error:'Invitation list unavailable.'},503);}
}
export async function POST(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;if(!isTrustedBrowserOrigin(req))return json({error:'Same-site request required.'},403);
 try{
  const text=await req.text();if(text.length>1200)return json({error:'Invalid invitation request.'},413);
  const parsed=input.safeParse(JSON.parse(text));if(!parsed.success)return json({error:'Invalid invitation request.'},400);
  const p=parsed.data,userId=auth.user.id,now=new Date();
  if(p.action==='redeem'){
   // Bind invitation to an already verified account; a guessed or forwarded email is not enough.
   const user=await prisma.user.findUnique({where:{id:userId},select:{email:true,emailVerified:true}});
   if(!user?.email||!user.emailVerified)return json({error:'Sign in with a verified email account to accept this invitation.'},403);
   const result=await prisma.$transaction(async tx=>{
    const invite=await tx.businessWorkspaceInvitation.findUnique({where:{tokenHash:digest(p.token)},include:{org:{select:{id:true,name:true,seats:true}}}});
    if(!invite||invite.revokedAt||invite.redeemedAt||invite.expiresAt<=now||invite.recipientEmail!==user.email!.toLowerCase())return {invalid:true} as const;
    const existing=await tx.membership.findUnique({where:{userId_orgId:{userId,orgId:invite.orgId}}});
    if(!existing&&await tx.membership.count({where:{orgId:invite.orgId}})>=invite.org.seats)return {full:true} as const;
    const used=await tx.businessWorkspaceInvitation.updateMany({where:{id:invite.id,redeemedAt:null,revokedAt:null,expiresAt:{gt:now}},data:{redeemedAt:now}});if(used.count!==1)return {invalid:true} as const;
    if(!existing)await tx.membership.create({data:{userId,orgId:invite.orgId,role:'MEMBER'}});
    return {workspace:{id:invite.org.id,name:invite.org.name}} as const;
   },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
   if('invalid' in result)return json({error:'Invitation invalid, expired, already used or intended for a different account.'},403);
   if('full' in result)return json({error:'Workspace seat limit reached.'},409);
   return json(result);
  }
  const member=await prisma.membership.findUnique({where:{userId_orgId:{userId,orgId:p.orgId}},select:{role:true}});if(!teamAccess(member?.role,true))return json({error:'Workspace owner/admin required.'},403);
  if(p.action==='revoke'){const result=await prisma.businessWorkspaceInvitation.updateMany({where:{id:p.invitationId,orgId:p.orgId,redeemedAt:null,revokedAt:null},data:{revokedAt:now}});return result.count?json({ok:true}):json({error:'Invitation unavailable.'},404);}
  const recipient=p.email.toLowerCase(),token=randomBytes(32).toString('hex'),expiry=new Date(now.getTime()+48*3600000);
  const result=await prisma.$transaction(async tx=>{
   const current=await tx.membership.findUnique({where:{userId_orgId:{userId,orgId:p.orgId}},select:{role:true}});if(!teamAccess(current?.role,true))return {forbidden:true} as const;
   const org=await tx.organization.findUnique({where:{id:p.orgId},select:{seats:true}});
   if(!org||await tx.membership.count({where:{orgId:p.orgId}})>=org.seats)return {full:true} as const;
   const active=await tx.businessWorkspaceInvitation.count({where:{orgId:p.orgId,revokedAt:null,redeemedAt:null,expiresAt:{gt:now}}});if(active>=10)return {full:true} as const;
   const invite=await tx.businessWorkspaceInvitation.create({data:{orgId:p.orgId,recipientEmail:recipient,tokenHash:digest(token),expiresAt:expiry},select:{id:true,expiresAt:true}});
   return {invite} as const;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  if('forbidden' in result)return json({error:'Workspace owner/admin required.'},403);if('full' in result)return json({error:'Workspace seat or pending invitation limit reached.'},409);
  return json({...result,token},201);
 }catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2034')return json({error:'Retry the concurrent update.'},409);return json({error:'Invitation could not be processed.'},503);}
}
