import {InputError,parseCSV,parseMoney} from './business-intelligence';
export const RETURNS_CLAIMS_COLUMNS=['return_id','order_id','channel','return_date','return_type','snapshot_as_of','expected_refund','actual_refund','refund_due_date','return_shipping_cost','expected_recovery','actual_recovery','recovery_due_date'] as const;
function iso(v:string,label:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw new InputError(label+' requires YYYY-MM-DD.');return v;}
function ref(v:string,label:string){if(!v||v.length>160)throw new InputError(label+' is required (max 160 characters).');return v;}
function due(v:string,expected:number,returnDate:string,label:string){if(!v&&!expected)return null;const d=iso(v,label);if(d<returnDate)throw new InputError(label+' cannot precede return date.');return d;}
function state(expected:number,actual:number,dueDate:string|null,asOf:string){if(actual>expected)return 'Over amount — reconcile';if(actual===expected)return 'Matched';return dueDate&&dueDate<asOf?'Overdue outstanding':'Pending outstanding';}
export function returnClaimsReport(csv:string,start:string,asOf:string){
 iso(start,'Period start');iso(asOf,'Snapshot');if(start>asOf)throw new InputError('Period start must be before snapshot.');
 const [head,...body]=parseCSV(csv);if(new Set(head).size!==head.length||RETURNS_CLAIMS_COLUMNS.some(c=>!head.includes(c)))throw new InputError('Use the supplied returns/claims snapshot template; required columns are missing.');
 const seen=new Set<string>(),all=body.map(row=>{
  if(row.length!==head.length)throw new InputError('Return row does not match header.');
  const r=Object.fromEntries(RETURNS_CLAIMS_COLUMNS.map(c=>[c,row[head.indexOf(c)]]));
  const id=ref(r.return_id,'Return ID'),order=ref(r.order_id,'Order ID'),channel=ref(r.channel,'Channel'),date=iso(r.return_date,'Return date'),snapshot=iso(r.snapshot_as_of,'Snapshot date');
  if(snapshot!==asOf)throw new InputError('Every supplied row must use the selected snapshot date. Do not reconstruct earlier snapshots from cumulative balances.');
  if(date>snapshot)throw new InputError('Return date cannot follow snapshot date.');
  if(!['RETURN','RTO','REFUND_ONLY'].includes(r.return_type))throw new InputError('Return type must be RETURN, RTO or REFUND_ONLY.');
  const k=JSON.stringify([channel,id]);if(seen.has(k))throw new InputError('Duplicate return ID within channel. Deduplicate before calculating.');seen.add(k);
  const expectedRefund=parseMoney(r.expected_refund,'Expected refund'),actualRefund=parseMoney(r.actual_refund,'Actual refund'),shipping=parseMoney(r.return_shipping_cost,'Return shipping cost'),expectedRecovery=parseMoney(r.expected_recovery,'Expected recovery'),actualRecovery=parseMoney(r.actual_recovery,'Actual recovery');
  const refundDue=due(r.refund_due_date,expectedRefund,date,'Refund due date'),recoveryDue=due(r.recovery_due_date,expectedRecovery,date,'Recovery due date');
  return {id,order,channel,date,kind:r.return_type,refundDue,recoveryDue,expectedRefund,actualRefund,shipping,expectedRecovery,actualRecovery,refundOpen:Math.max(0,expectedRefund-actualRefund),recoveryOpen:Math.max(0,expectedRecovery-actualRecovery),refundStatus:state(expectedRefund,actualRefund,refundDue,asOf),recoveryStatus:state(expectedRecovery,actualRecovery,recoveryDue,asOf)};
 });
 if(!all.length)throw new InputError('Supply at least one dated return snapshot row.');
 const rows=all.filter(r=>r.date>=start);
 const totals=rows.reduce((s,r)=>({refundOpen:s.refundOpen+r.refundOpen,recoveryOpen:s.recoveryOpen+r.recoveryOpen,shipping:s.shipping+r.shipping,overdueRefund:s.overdueRefund+(r.refundStatus.startsWith('Overdue')?r.refundOpen:0),overdueRecovery:s.overdueRecovery+(r.recoveryStatus.startsWith('Overdue')?r.recoveryOpen:0),exceptions:s.exceptions+Number(r.refundStatus!=='Matched'||r.recoveryStatus!=='Matched'),rto:s.rto+Number(r.kind==='RTO')}),{refundOpen:0,recoveryOpen:0,shipping:0,overdueRefund:0,overdueRecovery:0,exceptions:0,rto:0});
 return {rows,totals,excludedBeforePeriod:all.length-rows.length};
}
