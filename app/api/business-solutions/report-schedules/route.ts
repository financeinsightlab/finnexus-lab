import {NextResponse} from 'next/server';
import {Prisma} from '@prisma/client';
import {authorizeApi} from '@/lib/auth-guards';
import {prisma} from '@/lib/prisma';
import {isTrustedBrowserOrigin} from '@/lib/business-request-origin';
import {boundedDatasetJSON} from '@/lib/business-dataset-vault';
import {datasetId,datasetRole} from '@/lib/business-dataset-policy';
import {firstRunUTC,scheduleRequest,REPORT_SCHEDULE_LIMIT,nextScheduleRun,type ScheduleCadence} from '@/lib/business-report-schedule';
import {runDueBusinessReports} from '@/lib/business-report-schedule-worker';
import {validatedAlertRule} from '@/lib/business-report-alert';
import {verifiedReportRecipient} from '@/lib/business-report-notice';
export const dynamic='force-dynamic';export const runtime='nodejs';
const select={id:true,seriesId:true,label:true,sourceSchema:true,cadence:true,nextRunAt:true,enabled:true,lastRunAt:true,lastStatus:true,lastDatasetId:true,emailConsentVersion:true,alertRule:true,alertEvents:{select:{metric:true,unit:true,operator:true,threshold:true,actual:true,status:true,createdAt:true},orderBy:{createdAt:'desc'},take:10}} as const;
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
async function canManage(tx:Prisma.TransactionClient,userId:string,orgId:string){return datasetRole((await tx.membership.findUnique({where:{userId_orgId:{userId,orgId}},select:{role:true}}))?.role,true);}
export async function GET(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;
 const org=datasetId.safeParse(new URL(req.url).searchParams.get('org'));if(!org.success)return json({error:'Invalid company workspace.'},400);
 try{const result=await prisma.$transaction(async tx=>{if(!await canManage(tx,auth.user.id,org.data))return null;return tx.businessReportSchedule.findMany({where:{orgId:org.data},select,orderBy:{createdAt:'desc'},take:REPORT_SCHEDULE_LIMIT});},{isolationLevel:'RepeatableRead'});return result?json({schedules:result}):json({error:'Workspace owner or admin required.'},403);}catch{return json({error:'Report schedule storage unavailable.'},503);}
}
export async function POST(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;
 if(!isTrustedBrowserOrigin(req))return json({error:'Same-site request required.'},403);
 let data:unknown;try{data=await boundedDatasetJSON(req,8192);}catch{return json({error:'Invalid schedule payload.'},400);}
 const parsed=scheduleRequest.safeParse(data);if(!parsed.success)return json({error:'Invalid schedule, source, or explicit consent.'},400);
 const input=parsed.data,userId=auth.user.id;
 try{
  if(input.action==='runDue'){
   if(!await canManage(prisma,userId,input.orgId))return json({error:'Workspace owner or admin required.'},403);
   return json(await runDueBusinessReports({orgId:input.orgId,actorId:userId}));
  }
  const result=await prisma.$transaction(async tx=>{
   if(!await canManage(tx,userId,input.orgId))return {kind:'denied'} as const;
   if(input.action==='create'){
    if(input.alertRule&&!validatedAlertRule(input.sourceSchema,input.alertRule))return {kind:'alert'} as const;
    const series=await tx.businessDataset.findFirst({where:{seriesId:input.seriesId,orgId:input.orgId,archivedAt:null},select:{fileName:true,periodStart:true,periodEnd:true},orderBy:{version:'desc'}});
    if(!series||!series.fileName.toLowerCase().endsWith('.csv')||!series.periodStart||!series.periodEnd)return {kind:'source'} as const;
    if(await tx.businessReportSchedule.count({where:{orgId:input.orgId}})>=REPORT_SCHEDULE_LIMIT)return {kind:'full'} as const;
    const first=firstRunUTC(input.firstDate);
    if(input.cadence==='monthly'&&first.getUTCDate()>28)return {kind:'date'} as const;
    const emailRecipient=input.emailNoticeConsent?verifiedReportRecipient(await tx.user.findUnique({where:{id:userId},select:{email:true,emailVerified:true}})):null;
    if(input.emailNoticeConsent&&!emailRecipient)return {kind:'email'} as const;
    const row=await tx.businessReportSchedule.create({data:{orgId:input.orgId,ownerId:userId,seriesId:input.seriesId,label:input.label,sourceSchema:input.sourceSchema,cadence:input.cadence,consentVersion:input.consent,nextRunAt:first,...(emailRecipient?{emailRecipient,emailConsentVersion:input.emailNoticeConsent}:{}),...(input.alertRule?{alertRule:input.alertRule}:{})},select});
    return {kind:'saved',row} as const;
   }
   const prior=await tx.businessReportSchedule.findFirst({where:{id:input.id,orgId:input.orgId}});
   if(!prior)return {kind:'missing'} as const;
   if(input.action==='disableEmail'){
    const row=await tx.businessReportSchedule.update({where:{id:prior.id},data:{emailRecipient:null,emailConsentVersion:null},select});
    await tx.businessReportNotice.updateMany({where:{scheduleId:prior.id,status:'PENDING'},data:{status:'CANCELLED'}});
    return {kind:'saved',row} as const;
   }
   const enabled=input.action==='resume';const now=new Date();
   const row=await tx.businessReportSchedule.update({where:{id:prior.id},data:{enabled,...(enabled&&prior.nextRunAt<=now?{nextRunAt:nextScheduleRun(prior.nextRunAt,prior.cadence as ScheduleCadence,now)}:{})},select});
   return {kind:'saved',row} as const;
  },{isolationLevel:'Serializable'});
  if(result.kind==='denied')return json({error:'Workspace owner or admin required.'},403);
  if(result.kind==='source')return json({error:'Choose an active saved CSV version with both coverage dates.'},400);
  if(result.kind==='alert')return json({error:'Choose a supported metric and valid threshold for this report.'},400);
  if(result.kind==='email')return json({error:'Email notices require your currently verified account email.'},400);
  if(result.kind==='date')return json({error:'Monthly schedules must start on day 1-28.'},400);
  if(result.kind==='full')return json({error:'Company schedule limit reached. Existing records are preserved.'},409);
  if(result.kind==='missing')return json({error:'Schedule not found.'},404);
  return json({schedule:result.row},input.action==='create'?201:200);
 }catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2034')return json({error:'Concurrent update; reload and retry.'},409);return json({error:'Schedule operation unavailable. No source contents logged.'},503);}
}
