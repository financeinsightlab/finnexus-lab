import {z} from 'zod';
import {datasetId} from './business-dataset-policy';
import {calculateConnected,type DatasetSchema} from './business-data-workbench';
import {snapshotInput} from './business-report-history';
import {kpiAlertRule} from './business-report-alert';
import {REPORT_EMAIL_CONSENT} from './business-report-notice';
export const REPORT_SCHEDULE_LIMIT=5;
export const SCHEDULE_SCHEMA_IDS=['orders','budget','payables','customers','inventory','statement','liquidity','cash_ledger','open_receivable','open_payable','consolidation','budget_revisions','returns_claims','inventory_aging','trial_balance','commerce_lines','fulfillment'] as const;
export const REPORT_SCHEDULE_CONSENT='saved-source-report-schedule-v1';
const label=z.string().trim().min(1).max(80).refine(s=>!/[\u0000-\u001f\u007f]/.test(s));
const firstDate=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s);
export const scheduleRequest=z.discriminatedUnion('action',[
 z.object({action:z.literal('create'),orgId:datasetId,seriesId:datasetId,sourceSchema:z.enum(SCHEDULE_SCHEMA_IDS),label,cadence:z.enum(['daily','weekly','monthly']),firstDate,consent:z.literal(REPORT_SCHEDULE_CONSENT),alertRule:kpiAlertRule.optional(),emailNoticeConsent:z.literal(REPORT_EMAIL_CONSENT).optional()}).strict(),
 z.object({action:z.enum(['pause','resume','disableEmail']),orgId:datasetId,id:datasetId}).strict(),
 z.object({action:z.literal('runDue'),orgId:datasetId}).strict()
]);
export type ScheduleCadence='daily'|'weekly'|'monthly';
export function firstRunUTC(ymd:string){if(!firstDate.safeParse(ymd).success)throw Error('Invalid first review date');return new Date(ymd+'T00:00:00Z');}
export function nextScheduleRun(previous:Date,cadence:ScheduleCadence,now:Date){
 const monthDay=Math.min(previous.getUTCDate(),28);
 // Round to the next scheduled day after this run, skipping missed intervals. No catch-up bursts.
 if(cadence==='daily'||cadence==='weekly'){
  const interval=(cadence==='daily'?1:7)*86400000;
  return new Date(previous.getTime()+Math.max(1,Math.floor((now.getTime()-previous.getTime())/interval)+1)*interval);
 }
 const next=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),monthDay));
 if(next<=now||next<=previous)next.setUTCMonth(next.getUTCMonth()+1);
 return next;
}
export function scheduledSnapshot(input:{csv:string;schema:DatasetSchema;label:string;orgId:string;start:string;end:string}){
 const report=calculateConnected({[input.schema]:input.csv},input.start,input.end);
 if(report.errors.length||!report.reports.length)throw Error('Selected report cannot be calculated from this saved CSV.');
 const validated=snapshotInput.safeParse({label:input.label,orgId:input.orgId,periodStart:input.start,snapshotDate:input.end,reports:report.reports.map(r=>({id:r.id,title:r.title,metrics:r.metrics}))});
 if(!validated.success)throw Error('Calculated summary exceeds the permitted report format.');
 return validated.data;
}
