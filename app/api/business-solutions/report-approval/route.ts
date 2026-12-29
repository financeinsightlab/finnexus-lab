import {NextResponse} from 'next/server';
import {Prisma} from '@prisma/client';
import {authorizeApi} from '@/lib/auth-guards';
import {prisma} from '@/lib/prisma';
import {isTrustedBrowserOrigin} from '@/lib/business-request-origin';
import {boundedDatasetJSON} from '@/lib/business-dataset-vault';
import {reviewAction,reviewPermissions,nextReviewStatus,type ReviewStatus} from '@/lib/business-report-approval';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
async function scope(tx:Prisma.TransactionClient,snapshotId:string,userId:string){
 const s=await tx.businessReportSnapshot.findFirst({where:{id:snapshotId,orgId:{not:null},org:{memberships:{some:{userId,role:{in:['OWNER','ADMIN','MEMBER']}}}}},select:{id:true,orgId:true,review:{select:{status:true,revision:true,submittedById:true}}}});
 if(!s?.orgId)return null;const member=await tx.membership.findUnique({where:{userId_orgId:{userId,orgId:s.orgId}},select:{role:true}});if(!member)return null;
 return {status:(s.review?.status??'DRAFT') as ReviewStatus,revision:s.review?.revision??0,submittedBy:s.review?.submittedById??null,role:member.role};
}
const eventSelect={revision:true,actorRole:true,action:true,status:true,reason:true,createdAt:true,actor:{select:{name:true}}} as const;
export async function GET(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;
 const id=new URL(req.url).searchParams.get('snapshot');if(!id||id.length>80)return json({error:'Invalid company report.'},400);
 try{const result=await prisma.$transaction(async tx=>{const state=await scope(tx,id,auth.user.id);if(!state)return null;const events=await tx.businessReportReviewEvent.findMany({where:{snapshotId:id},select:eventSelect,orderBy:{revision:'desc'},take:30});return {status:state.status,revision:state.revision,...reviewPermissions(state.status,state.role,auth.user.id,state.submittedBy),events:events.map(e=>({revision:e.revision,actorRole:e.actorRole,actorName:e.actor?.name??'Workspace member',action:e.action,status:e.status,reason:e.reason,createdAt:e.createdAt}))};},{isolationLevel:'RepeatableRead'});return result?json(result):json({error:'Company report not available.'},404);}catch{return json({error:'Report review unavailable.'},503);}
}
export async function POST(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;
 if(!isTrustedBrowserOrigin(req))return json({error:'Same-site request required.'},403);
 let body:unknown;try{body=await boundedDatasetJSON(req,4096);}catch{return json({error:'Invalid review payload.'},400);}
 const parsed=reviewAction.safeParse(body);if(!parsed.success)return json({error:'Invalid review action.'},400);
 const x=parsed.data,userId=auth.user.id;
 try{const result=await prisma.$transaction(async tx=>{
  const current=await scope(tx,x.snapshotId,userId);if(!current)return {kind:'missing'} as const;
  if(current.revision!==x.expectedRevision)return {kind:'stale'} as const;
  if(current.revision>=100)return {kind:'full'} as const;
  const next=nextReviewStatus({status:current.status,role:current.role,userId,submittedBy:current.submittedBy,action:x.action,reason:x.reason});
  if(!next)return {kind:'denied'} as const;
  const newRevision=current.revision+1,submitter=x.action==='submit'?userId:current.submittedBy;
  await tx.businessReportReview.upsert({where:{snapshotId:x.snapshotId},create:{snapshotId:x.snapshotId,status:next,revision:newRevision,submittedById:submitter},update:{status:next,revision:newRevision,submittedById:submitter}});
  await tx.businessReportReviewEvent.create({data:{snapshotId:x.snapshotId,revision:newRevision,actorId:userId,actorRole:current.role,action:x.action,status:next,reason:x.reason||null}});
  return {kind:'success',status:next,revision:newRevision} as const;
 },{isolationLevel:'Serializable'});
 if(result.kind==='missing')return json({error:'Company report not available.'},404);
 if(result.kind==='stale'||result.kind==='full')return json({error:'Review changed or history limit reached. Reload before continuing.'},409);
 if(result.kind==='denied')return json({error:'Action not permitted. A different owner/admin must review a submitted report; change requests need a reason.'},403);
 return json({status:result.status,revision:result.revision},201);
 }catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&(e.code==='P2034'||e.code==='P2002'))return json({error:'Concurrent review update. Reload and retry.'},409);return json({error:'Report review not saved.'},503);}
}
