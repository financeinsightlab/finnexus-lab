import {describe,it,expect} from 'vitest';
import {scheduleRequest,scheduledSnapshot,REPORT_SCHEDULE_CONSENT} from './business-report-schedule';
import {evaluateReportAlert,alertMetrics} from './business-report-alert';
import {BUDGET_REVISIONS_COLUMNS} from './business-budget-revisions';
import {RETURNS_CLAIMS_COLUMNS} from './business-returns-claims';
import {INVENTORY_AGE_COLUMNS} from './business-inventory-aging';
import {TRIAL_BALANCE_COLUMNS} from './business-trial-balance';
import {COMMERCE_LINE_COLUMNS} from './business-commerce-line-profit';
import {FULFILLMENT_COLUMNS} from './business-fulfillment-queue';

const cases = [
 {schema:'budget_revisions', id:'budget-revision-compare', columns:BUDGET_REVISIONS_COLUMNS, rows:['BASE,2027-01,Sales,Revenue,revenue,1000','REVISED,2027-01,Sales,Revenue,revenue,1300','BASE,2027-01,Ops,Payroll,expense,400','REVISED,2027-01,Ops,Payroll,expense,500'],metric:'Matched planned lines',expected:2},
 {schema:'returns_claims', id:'returns-claims', columns:RETURNS_CLAIMS_COLUMNS, rows:['R01,O1,Market,2026-12-01,RTO,2026-12-29,500,300,2026-12-10,75,200,50,2026-12-15'],metric:'Return cases',expected:1},
 {schema:'inventory_aging',id:'inventory-aging',columns:INVENTORY_AGE_COLUMNS,rows:['SKU1,Store,L1,2026-08-01,2026-12-29,10,100'],metric:'Remaining inventory units',expected:10},
 {schema:'trial_balance',id:'trial-balance-review',columns:TRIAL_BALANCE_COLUMNS,rows:['2026-12,Bank,Current assets,DR,1000,0','2026-12,Sales,Income,CR,0,1000'],metric:'Contrary normal-side ledgers',expected:0},
 {schema:'commerce_lines',id:'commerce-line-profit',columns:COMMERCE_LINE_COLUMNS,rows:['Shopify,Store,100,L1,S1,2026-12-01,INR,2,300,20,0,10,20,10,100','Amazon,Market,100,L1,S1,2026-12-02,INR,1,100,0,20,10,10,5,30'],metric:'Distinct platform-store orders',expected:2},
 {schema:'fulfillment',id:'fulfillment-queue',columns:FULFILLMENT_COLUMNS,rows:['2026-12-29,Store,A,S1,10,0,4,2026-12-25,2026-12-28,PARTIAL'],metric:'Remaining units',expected:6}
] as const;

describe('expanded private recurring report coverage',()=>{
 for(const f of cases)it('validates, calculates and evaluates '+f.schema,()=>{
   const request={action:'create',orgId:'org1',seriesId:'series1',label:'Fictional source',sourceSchema:f.schema,cadence:'weekly',firstDate:'2026-12-01',consent:REPORT_SCHEDULE_CONSENT};
   expect(scheduleRequest.safeParse(request).success).toBe(true);
   expect(scheduleRequest.safeParse({...request,consent:'wrong'}).success).toBe(false);
   const input={csv:[f.columns.join(','),...f.rows].join('\n'),schema:f.schema,label:'Fictional source',orgId:'org1',start:'2026-12-01',end:'2026-12-29'};
   const snapshot=scheduledSnapshot(input);
   expect(snapshot.reports).toHaveLength(1);
   expect(snapshot.reports[0].id).toBe(f.id);
   expect(Object.keys(snapshot.reports[0]).sort()).toEqual(['id','metrics','title']);
   expect(snapshot.reports[0].metrics.find(([key])=>key===f.metric)?.[1]).toBe(String(f.expected));
   expect(alertMetrics(f.schema).find(x=>x.metric===f.metric)?.unit).toBe('number');
   expect(evaluateReportAlert(f.schema,{metric:f.metric,operator:'above',threshold:String(f.expected-1)},snapshot.reports)?.status).toBe('TRIGGERED');
   expect(evaluateReportAlert(f.schema,{metric:f.metric,operator:'above',threshold:String(f.expected)},snapshot.reports)?.status).toBe('NOT_TRIGGERED');
   expect(()=>scheduledSnapshot({...input,csv:'bad'})).toThrow();
 });
});