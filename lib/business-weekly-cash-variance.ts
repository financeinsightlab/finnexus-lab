import {InputError,parseCSV,parseMoney} from './business-intelligence';
import {actualCashLedger} from './business-management';
export const WEEK_CASH_PLAN_COLUMNS=['week_start','expected_receipts_inr','expected_payments_inr','actual_coverage'] as const;
const DAY=86400000;
const day=(s:string)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw new InputError('Use YYYY-MM-DD dates.');return Date.parse(s);};
const iso=(v:number)=>new Date(v).toISOString().slice(0,10);
export function weeklyCashVariance(plan:string,ledger:string,asOf:string){
 const cutoff=day(asOf),[h,...raw]=parseCSV(plan);
 if(new Set(h).size!==h.length||WEEK_CASH_PLAN_COLUMNS.some(c=>!h.includes(c))||!raw.length||raw.length>13)throw new InputError('Supply one to thirteen contiguous weekly plan rows.');
 const ledgerRows=actualCashLedger(ledger,asOf).rows;
 const plans=raw.map(row=>{if(row.length!==h.length)throw new InputError('Weekly plan row column mismatch.');const r=Object.fromEntries(WEEK_CASH_PLAN_COLUMNS.map(c=>[c,row[h.indexOf(c)]]));if(!['COMPLETE','PARTIAL','NOT_AVAILABLE'].includes(r.actual_coverage))throw new InputError('Declare actual coverage COMPLETE, PARTIAL or NOT_AVAILABLE.');const start=day(r.week_start),end=start+6*DAY;if(r.actual_coverage==='COMPLETE'&&end>cutoff)throw new InputError('Future or partial calendar weeks cannot be marked complete.');if(start>cutoff&&r.actual_coverage==='PARTIAL')throw new InputError('A future week cannot contain partial actuals.');return {start,end,receipt:parseMoney(r.expected_receipts_inr),payment:parseMoney(r.expected_payments_inr),coverage:r.actual_coverage};}).sort((a,b)=>a.start-b.start);
 if(plans.some((x,i)=>i>0&&x.start!==plans[i-1].start+7*DAY))throw new InputError('Weekly plan dates must be unique and exactly seven days apart.');
 const rows=plans.map(p=>{const ledger=ledgerRows.filter(x=>{const at=day(x.date);return at>=p.start&&at<=p.end;});if(p.coverage==='NOT_AVAILABLE'&&ledger.length)throw new InputError('Actual ledger rows exist for a week declared NOT_AVAILABLE. Correct the coverage declaration.');
  const observedReceipts=ledger.reduce((s,x)=>s+(x.direction==='receipt'?x.amount:0),0),observedPayments=ledger.reduce((s,x)=>s+(x.direction==='payment'?x.amount:0),0),planned=p.receipt-p.payment,complete=p.coverage==='COMPLETE';
  return {start:iso(p.start),end:iso(p.end),plannedReceipts:p.receipt,plannedPayments:p.payment,plannedNet:planned,coverage:p.coverage,actualReceipts:p.coverage==='NOT_AVAILABLE'?null:observedReceipts,actualPayments:p.coverage==='NOT_AVAILABLE'?null:observedPayments,actualNet:p.coverage==='NOT_AVAILABLE'?null:observedReceipts-observedPayments,variance:complete?observedReceipts-observedPayments-planned:null,transactions:ledger.length};});
 const complete=rows.filter(x=>x.coverage==='COMPLETE');const totals=complete.reduce((s,x)=>({planned:s.planned+x.plannedNet,actual:s.actual+x.actualNet!,variance:s.variance+x.variance!}),{planned:0,actual:0,variance:0});
 return {rows,completeCount:complete.length,plannedComplete:complete.length?totals.planned:null,actualComplete:complete.length?totals.actual:null,varianceComplete:complete.length?totals.variance:null,transactionsOutsidePlan:ledgerRows.filter(x=>!plans.some(p=>day(x.date)>=p.start&&day(x.date)<=p.end)).length};
}
