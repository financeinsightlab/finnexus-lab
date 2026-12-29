import {NextResponse} from 'next/server';
import {Prisma} from '@prisma/client';
import {authorizeApi} from '@/lib/auth-guards';
import {prisma} from '@/lib/prisma';
import {snapshotInput,teamAccess} from '@/lib/business-report-history';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const sameOrigin=(req:Request)=>{const origin=req.headers.get('origin');return origin===new URL(req.url).origin;};
const access=async(userId:string,orgId:string|null,write=false)=>!orgId||teamAccess((await prisma.membership.findUnique({where:{userId_orgId:{userId,orgId}},select:{role:true}}))?.role,write);
const scope=(userId:string,orgId:string|null)=>orgId?{orgId}:{orgId:null,ownerId:userId};
const select={id:true,label:true,periodStart:true,snapshotDate:true,reports:true,createdAt:true} as const;
export async function GET(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;const userId=auth.user.id,orgId=new URL(req.url).searchParams.get('org');
 if(orgId&&orgId.length>80)return json({error:'Invalid workspace.'},400);
 try{if(!await access(userId,orgId))return json({error:'Workspace access required.'},403);
 const [memberships,snapshots]=await Promise.all([prisma.membership.findMany({where:{userId,role:{in:['OWNER','ADMIN','MEMBER']}},select:{role:true,org:{select:{id:true,name:true}}},take:50}),prisma.businessReportSnapshot.findMany({where:scope(userId,orgId),select,orderBy:{createdAt:'desc'},take:50})]);
 return json({workspaces:memberships.map(x=>({id:x.org.id,name:x.org.name,canWrite:teamAccess(x.role,true)})),snapshots,canWrite:await access(userId,orgId,true)});
 }catch{return json({error:'Report history unavailable.'},503);}
}
export async function POST(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;if(!sameOrigin(req))return json({error:'Same-site request required.'},403);
 const length=Number(req.headers.get('content-length')??0);if(length>25000)return json({error:'Payload too large.'},413);
 try{const text=await req.text();if(text.length>25000)return json({error:'Payload too large.'},413);const parsed=snapshotInput.safeParse(JSON.parse(text));if(!parsed.success)return json({error:'Invalid report summary; raw rows are not accepted.'},400);
 const {orgId:org,label,periodStart,snapshotDate,reports}=parsed.data,orgId=org??null,userId=auth.user.id;
 if(!await access(userId,orgId,true))return json({error:'Workspace write access required.'},403);
 const saved=await prisma.$transaction(async tx=>{
  if(orgId&&!teamAccess((await tx.membership.findUnique({where:{userId_orgId:{userId,orgId}},select:{role:true}}))?.role,true))return {forbidden:true} as const;
  if(await tx.businessReportSnapshot.count({where:scope(userId,orgId)})>=50)return {full:true} as const;
  return {snapshot:await tx.businessReportSnapshot.create({data:{ownerId:userId,orgId,label,periodStart,snapshotDate,reports},select})} as const;
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 if('forbidden' in saved)return json({error:'Workspace write access required.'},403);if('full' in saved)return json({error:'Workspace has reached its 50-summary limit.'},409);return json(saved,201);
 }catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2034')return json({error:'Please retry after the concurrent update.'},409);return json({error:'Report history save failed.'},503);}
}
