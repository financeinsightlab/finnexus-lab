import {z} from 'zod';
export type AlertUnit='INR'|'number'|'x';
const metricNames={
 orders:{'Net sales':'INR','Contribution':'INR','Difference':'INR','Exceptions':'number'},
 budget:{'Actual revenue':'INR','Actual result':'INR','Budget result':'INR','Favorable variance':'INR'},
 payables:{'Open bills':'number','Total payable':'INR','Overdue':'INR','Due in next 30 days':'INR'},
 customers:{'Customers':'number','Repeat customers':'number','Observed sales':'INR','Contribution':'INR'},
 inventory:{'Stock value':'INR','Below reorder point':'number','No sales':'number','SKU/channel combinations':'number'},
 statement:{'Gross result':'INR','Operating result':'INR','Net result':'INR'},
 liquidity:{'Working capital':'INR','Current ratio':'x','Quick ratio':'x'},
 cash_ledger:{'Receipts':'INR','Payments':'INR','Net movement':'INR','Movements':'number'},
 open_receivable:{'Open items':'number','Currencies':'number'},
 open_payable:{'Open items':'number','Currencies':'number'},
 consolidation:{'Entities':'number'},
 budget_revisions:{'Matched planned lines':'number','Unmatched lines':'number','Matched planned result change':'INR'},
 returns_claims:{'Return cases':'number','Open refunds':'INR','Overdue refunds':'INR','Overdue recovery':'INR','Cases to review':'number'},
 inventory_aging:{'Remaining inventory units':'number','Remaining stock value':'INR','91+ day stock value':'INR'},
 trial_balance:{'Closing debit':'INR','Closing credit':'INR','Debit minus credit':'INR','Contrary normal-side ledgers':'number'},
 commerce_lines:{'Distinct platform-store orders':'number','Supplied net sales':'INR','Contribution after allocated costs':'INR'},
 fulfillment:{'Remaining units':'number','Past promised ship date units':'number','Source status conflicts':'number'}
} as const satisfies Record<string,Record<string,AlertUnit>>;
export const alertMetrics=(schema:string)=>Object.entries((metricNames as Record<string,Record<string,AlertUnit>>)[schema]??{}).map(([metric,unit])=>({metric,unit}));
const threshold=z.string().trim().regex(/^-?\d{1,10}(?:\.\d{1,2})?$/);
export const kpiAlertRule=z.object({metric:z.string().min(1).max(64),operator:z.enum(['below','above']),threshold}).strict();
export type KpiAlertRule=z.infer<typeof kpiAlertRule>;
export function validatedAlertRule(schema:string,rule:unknown){
 const r=kpiAlertRule.safeParse(rule);if(!r.success)return null;
 const spec=alertMetrics(schema).find(x=>x.metric===r.data.metric);
 if(!spec||spec.unit==='number'&&!Number.isInteger(Number(r.data.threshold)))return null;
 return {...r.data,unit:spec.unit};
}
function valueInUnit(display:string,unit:AlertUnit){
 const t=display.trim().replace(/\u00a0/g,'');
 // The units come from the schema allowlist, never inferred across unrelated or multi-currency metrics.
 let v:string;
 if(unit==='INR'){if(!/^-?₹[\d,]+(?:\.\d{1,2})?$/.test(t))return null;v=t.replace(/[₹,]/g,'');}
 else if(unit==='x'){if(!/^-?\d+(?:\.\d+)?x$/.test(t))return null;v=t.slice(0,-1);}
 else{if(!/^-?\d+$/.test(t))return null;v=t;}
 const n=Number(v);return Number.isFinite(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER?n:null;
}
export function evaluateReportAlert(schema:string,rule:unknown,reports:{metrics:[string,string][]}[]){
 const r=validatedAlertRule(schema,rule);if(!r)return null;
 const matches=reports.flatMap(x=>x.metrics.filter(([key])=>key===r.metric));
 const actual=matches.length===1?matches[0][1]:null;
 const n=actual===null?null:valueInUnit(actual,r.unit),target=Number(r.threshold);
 const status=n===null?'UNAVAILABLE':(r.operator==='below'?n<target:n>target)?'TRIGGERED':'NOT_TRIGGERED';
 return {...r,actual:n===null?null:actual,status};
}
