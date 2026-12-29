import {NextResponse} from 'next/server';
import {Prisma} from '@prisma/client';
import {authorizeApi} from '@/lib/auth-guards';
import {prisma} from '@/lib/prisma';
import {datasetId} from '@/lib/business-dataset-policy';
import {isTrustedBrowserOrigin} from '@/lib/business-request-origin';
import {parseDashboardLayout} from '@/lib/business-dashboard-layout';
import {dashboardLayoutSave,canSavePrivateLayout,layoutRevisionMatches} from '@/lib/business-dashboard-layout-policy';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const denied=()=>json({error:'Workspace membership required.'},403);
const metadata={pins:true,revision:true,updatedAt:true} as const;
async function allowed(tx:Prisma.TransactionClient,userId:string,orgId:string){const row=await tx.membership.findUnique({where:{userId_orgId:{userId,orgId}},select:{role:true}});return canSavePrivateLayout(row?.role);}
function failure(error:unknown){if(error instanceof Prisma.PrismaClientKnownRequestError&&['P2034','P2002'].includes(error.code))return json({error:'Concurrent save. Reload the company layout and retry.'},409);return json({error:'Private dashboard layout service unavailable. Browser-only layouts still work.'},503);}
async function requestJSON(req:Request){
 const cap=8192,advertised=Number(req.headers.get('content-length')||0);
 if(advertised>cap||!req.body)throw Error('Invalid request size');
 const reader=req.body.getReader();const decoder=new TextDecoder();let text='',total=0;
 try{for(;;){const part=await reader.read();if(part.done)break;total+=part.value.byteLength;if(total>cap){await reader.cancel();throw Error('Invalid request size');}text+=decoder.decode(part.value,{stream:true});}text+=decoder.decode();return JSON.parse(text);}finally{reader.releaseLock();}
}
export async function GET(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;
 const parsed=datasetId.safeParse(new URL(req.url).searchParams.get('org'));if(!parsed.success)return json({error:'Invalid workspace.'},400);
 const orgId=parsed.data,userId=auth.user.id;
 try{
  const result=await prisma.$transaction(async tx=>{
   if(!await allowed(tx,userId,orgId))return {kind:'denied'} as const;
   const row=await tx.businessDashboardLayout.findUnique({where:{orgId_userId:{orgId,userId}},select:metadata});
   return {kind:'ok',layout:row?{pins:parseDashboardLayout(row.pins),revision:row.revision,updatedAt:row.updatedAt}:null} as const;
  },{isolationLevel:'RepeatableRead'});
  return result.kind==='denied'?denied():json({layout:result.layout});
 }catch(e){return failure(e);}
}
export async function POST(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;
 if(!isTrustedBrowserOrigin(req))return json({error:'Same-site request required.'},403);
 let body:unknown;
 try{body=await requestJSON(req);}catch{return json({error:'Invalid layout request or size.'},400);}
 const parsed=dashboardLayoutSave.safeParse(body);if(!parsed.success)return json({error:'Provide up to 12 distinct metric identifiers and the current revision. Financial values must not be sent.'},400);
 const {orgId,pins,expectedRevision}=parsed.data,userId=auth.user.id;
 try{
  const result=await prisma.$transaction(async tx=>{
   if(!await allowed(tx,userId,orgId))return {kind:'denied'} as const;
   const current=await tx.businessDashboardLayout.findUnique({where:{orgId_userId:{orgId,userId}},select:{revision:true}});
   if(!layoutRevisionMatches(current?.revision??null,expectedRevision))return {kind:'conflict'} as const;
   const safePins=pins.map(p=>({reportId:p.reportId,metric:p.metric}));
   const row=await tx.businessDashboardLayout.upsert({where:{orgId_userId:{orgId,userId}},create:{orgId,userId,pins:safePins,revision:1},update:{pins:safePins,revision:{increment:1}},select:metadata});
   return {kind:'ok',layout:{pins:parseDashboardLayout(row.pins),revision:row.revision,updatedAt:row.updatedAt}} as const;
  },{isolationLevel:'Serializable'});
  if(result.kind==='denied')return denied();if(result.kind==='conflict')return json({error:'A saved layout already exists or was changed on another device. Restore it before replacing.'},409);return json({layout:result.layout});
 }catch(e){return failure(e);}
}
