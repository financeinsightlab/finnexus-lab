import 'server-only';
import {prisma} from '@/lib/prisma';
import {datasetRole} from '@/lib/business-dataset-policy';
import {datasetKey,decryptDataset} from '@/lib/business-dataset-vault';
import {nextScheduleRun,scheduledSnapshot,SCHEDULE_SCHEMA_IDS,REPORT_SCHEDULE_CONSENT,type ScheduleCadence} from '@/lib/business-report-schedule';
import type {DatasetSchema} from '@/lib/business-data-workbench';
import {evaluateReportAlert} from '@/lib/business-report-alert';
import {REPORT_EMAIL_CONSENT} from '@/lib/business-report-notice';
export async function runDueBusinessReports({orgId,actorId,now=new Date()}:{orgId?:string;actorId?:string;now?:Date}={}){
 if(actorId&&!orgId)throw Error('Manual execution requires a company workspace.');
 const due=await prisma.businessReportSchedule.findMany({where:{enabled:true,nextRunAt:{lte:now},...(orgId?{orgId}:{})},select:{id:true},orderBy:{nextRunAt:'asc'},take:3});
 let created=0,skipped=0,errors=0;
 for(const item of due){
  try{
   const outcome=await prisma.$transaction(async tx=>{
    const schedule=await tx.businessReportSchedule.findUnique({where:{id:item.id}});
    if(!schedule||!schedule.enabled||schedule.nextRunAt>now||orgId&&schedule.orgId!==orgId)return 'skipped' as const;
    const role=async(userId:string)=>(await tx.membership.findUnique({where:{userId_orgId:{userId,orgId:schedule.orgId}},select:{role:true}}))?.role;
    if(actorId&&!datasetRole(await role(actorId),true))return 'skipped' as const;
    if(!datasetRole(await role(schedule.ownerId),true)){
     await tx.businessReportSchedule.update({where:{id:schedule.id},data:{enabled:false,lastRunAt:now,lastStatus:'OWNER_ACCESS_REVOKED'}});
     return 'skipped' as const;
    }
    if(schedule.consentVersion!==REPORT_SCHEDULE_CONSENT){await tx.businessReportSchedule.update({where:{id:schedule.id},data:{enabled:false,lastRunAt:now,lastStatus:'CONSENT_REQUIRED'}});return 'skipped' as const;}
    const nextRunAt=nextScheduleRun(schedule.nextRunAt,schedule.cadence as ScheduleCadence,now);
    const finish=async(lastStatus:string,lastDatasetId?:string)=>{
     await tx.businessReportSchedule.update({where:{id:schedule.id},data:{nextRunAt,lastRunAt:now,lastStatus,...(lastDatasetId?{lastDatasetId}:{})}});
    };
    const source=await tx.businessDataset.findFirst({where:{orgId:schedule.orgId,seriesId:schedule.seriesId,archivedAt:null},orderBy:{version:'desc'}});
    if(!source){await finish('NO_ACTIVE_SOURCE');return 'skipped' as const;}
    if(source.id===schedule.lastDatasetId){await finish('UNCHANGED_SOURCE');return 'skipped' as const;}
    if(!source.fileName.toLowerCase().endsWith('.csv')||!source.periodStart||!source.periodEnd||!SCHEDULE_SCHEMA_IDS.includes(schedule.sourceSchema as typeof SCHEDULE_SCHEMA_IDS[number])){await finish('INPUT_NOT_SUPPORTED');return 'errors' as const;}
    if(await tx.businessReportSnapshot.count({where:{orgId:schedule.orgId}})>=50){await finish('REPORT_HISTORY_FULL');return 'errors' as const;}
    const key=datasetKey();if(!key){await finish('STORAGE_NOT_CONFIGURED');return 'errors' as const;}
    let report;
    try{
     const bytes=decryptDataset(source.ciphertext,source.nonce,source.tag,key,source);
     const csv=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
     report=scheduledSnapshot({csv,schema:schedule.sourceSchema as DatasetSchema,label:schedule.label,orgId:schedule.orgId,start:source.periodStart,end:source.periodEnd});
    }catch{await finish('SOURCE_VALIDATION_FAILED');return 'errors' as const;}
    const snapshot=await tx.businessReportSnapshot.create({data:{ownerId:schedule.ownerId,orgId:schedule.orgId,label:report.label,periodStart:report.periodStart,snapshotDate:report.snapshotDate,reports:report.reports}});
    const alert=schedule.alertRule?evaluateReportAlert(schedule.sourceSchema,schedule.alertRule,report.reports):null;
    if(alert){await tx.businessReportScheduleAlert.create({data:{scheduleId:schedule.id,snapshotId:snapshot.id,metric:alert.metric,unit:alert.unit,operator:alert.operator,threshold:alert.threshold,actual:alert.actual,status:alert.status}});}
    if(process.env.BUSINESS_REPORT_EMAIL_ENABLED==='true'&&schedule.emailConsentVersion===REPORT_EMAIL_CONSENT&&schedule.emailRecipient){
     await tx.businessReportNotice.create({data:{scheduleId:schedule.id,snapshotId:snapshot.id,recipient:schedule.emailRecipient}});
    }
    await finish('SUMMARY_SAVED',source.id);return 'created' as const;
   },{isolationLevel:'Serializable',timeout:12000});
   if(outcome==='created')created++;else if(outcome==='errors')errors++;else skipped++;
  }catch{errors++;}
 }
 return {checked:due.length,created,skipped,errors};
}
