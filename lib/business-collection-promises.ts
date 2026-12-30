import {InputError,readInvoices,parseCSV,parseMoney} from './business-intelligence';
export const COLLECTION_PROMISE_COLUMNS=['snapshot_date','invoice_id','promise_date','promised_amount_inr','promise_status'] as const;
const date=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function collectionPromiseReview(invoicesCSV:string,promisesCSV:string,asOf:string){
 if(!date(asOf))throw new InputError('Select a valid snapshot date.');
 const invoices=readInvoices(invoicesCSV),lookup=new Map(invoices.map(x=>[x.id,x]));if(invoices.some(x=>x.date>asOf))throw new InputError('Invoice issued after selected snapshot.');
 const [h,...raw]=parseCSV(promisesCSV);if(new Set(h).size!==h.length||COLLECTION_PROMISE_COLUMNS.some(c=>!h.includes(c)))throw new InputError('Use the collection promise snapshot template.');
 const promises=new Map<string,{date:string;amount:number;status:string}>();
 for(const row of raw){if(row.length!==h.length)throw new InputError('Promise row column mismatch.');const r=Object.fromEntries(COLLECTION_PROMISE_COLUMNS.map(c=>[c,row[h.indexOf(c)]]));const invoice=lookup.get(r.invoice_id);
 if(r.snapshot_date!==asOf||!invoice||!date(r.promise_date)||r.promise_date<invoice.date||!['OPEN','SATISFIED','CANCELLED'].includes(r.promise_status))throw new InputError('Use matching snapshot, existing exact invoice ID, valid promise date and OPEN/SATISFIED/CANCELLED status.');
 if(promises.has(r.invoice_id))throw new InputError('Duplicate promise snapshot for an invoice. Supply latest single status only.');
 const amount=parseMoney(r.promised_amount_inr,'Promised amount');if(amount<=0)throw new InputError('Promised amount must be positive.');promises.set(r.invoice_id,{date:r.promise_date,amount,status:r.promise_status});}
 let openTotal=0,validOpenPromises=0,pastOpen=0,unpromised=0,conflict=0;
 const rows=invoices.flatMap(x=>{const open=x.amount-x.paid,p=promises.get(x.id);if(!open&&!p)return[];openTotal+=open;
 const status=p?.status==='OPEN'&&p.amount>open?'Open promise exceeds open balance':p?.status==='OPEN'&&p.date<asOf?'Past promised date; verify collection':p?.status==='OPEN'?'Open promise due on supplied date':open>0?'Open invoice without active promise':'No open invoice';
 if(status==='Open promise exceeds open balance')conflict++;else if(p?.status==='OPEN'){validOpenPromises+=p.amount;if(p.date<asOf)pastOpen++;}else if(open>0)unpromised++;
 return[{id:x.id,customer:x.customer,due:x.due,open,promiseDate:p?.date??null,promiseAmount:p?.amount??null,promiseStatus:p?.status??'Not supplied',status}];});
 const timeline={past:0,next7:0,next30:0,later:0,uncovered:0,overdueUncovered:0};
 const customers=new Map<string,{customer:string;open:number;overdue:number;consistentPromise:number;pastPromise:number;uncovered:number;overdueUncovered:number;conflicts:number}>();
 const queue=rows.filter(x=>x.open>0||x.status==='Open promise exceeds open balance').map(x=>{
  const conflict=x.status==='Open promise exceeds open balance',valid=x.promiseStatus==='OPEN'&&!conflict&&x.promiseAmount!==null;
  const covered=valid?x.promiseAmount!:0,uncovered=x.open-covered,overdue=x.due<asOf;
  const days=valid?Math.round((Date.parse(x.promiseDate!)-Date.parse(asOf))/86400000):null;
  const bucket=days===null?'No consistent active promise':days<0?'Past promised date':days<=7?'Today through 7 days':days<=30?'8 through 30 days':'Beyond 30 days';
  if(days!==null){if(days<0)timeline.past+=covered;else if(days<=7)timeline.next7+=covered;else if(days<=30)timeline.next30+=covered;else timeline.later+=covered;}
  timeline.uncovered+=uncovered;if(overdue)timeline.overdueUncovered+=uncovered;
  const customer=customers.get(x.customer)??{customer:x.customer,open:0,overdue:0,consistentPromise:0,pastPromise:0,uncovered:0,overdueUncovered:0,conflicts:0};
  customer.open+=x.open;customer.overdue+=overdue?x.open:0;customer.consistentPromise+=covered;customer.pastPromise+=days!==null&&days<0?covered:0;customer.uncovered+=uncovered;customer.overdueUncovered+=overdue?uncovered:0;customer.conflicts+=Number(conflict);customers.set(x.customer,customer);
  const priority=conflict?0:days!==null&&days<0?1:overdue&&uncovered>0?2:days!==null&&days<=7?3:4;
  return {...x,covered,uncovered,overdue,bucket,priority,review:['Reconcile conflict','Verify past promise','Review uncovered overdue balance','Review upcoming promise','Monitor'][priority]};
 }).sort((a,b)=>a.priority-b.priority||b.uncovered-a.uncovered||a.due.localeCompare(b.due)||a.id.localeCompare(b.id));
 return {rows,openTotal,validOpenPromises,pastOpen,unpromised,conflict,timeline,queue,customers:[...customers.values()].sort((a,b)=>b.overdueUncovered-a.overdueUncovered||b.open-a.open||a.customer.localeCompare(b.customer))};
}
