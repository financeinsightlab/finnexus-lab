import {InputError,parseCSV} from './business-intelligence';
export const FULFILLMENT_COLUMNS=['snapshot_date','channel','order_id','sku','ordered_units','cancelled_units','shipped_units','promised_ship_date','last_event_date','source_status'] as const;
const day=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const count=(s:string)=>{if(!/^\d{1,9}$/.test(s))throw new InputError('Use nonnegative whole units.');return Number(s);};
export function fulfillmentQueue(source:string,asOf:string){
 if(!day(asOf))throw new InputError('Use a valid snapshot date.');
 const [h,...raw]=parseCSV(source);if(new Set(h).size!==h.length||FULFILLMENT_COLUMNS.some(k=>!h.includes(k))||!raw.length)throw new InputError('Use a populated fulfillment snapshot template.');
 const seen=new Set<string>();let pending=0,overdue=0,dueThree=0,statusMismatch=0,totalOrdered=0,totalShipped=0,cancelled=0;
 const rows=raw.map(r=>{if(r.length!==h.length)throw new InputError('Fulfillment row column mismatch.');const v=Object.fromEntries(FULFILLMENT_COLUMNS.map(k=>[k,r[h.indexOf(k)]]));if(v.snapshot_date!==asOf||!v.channel||!v.order_id||!v.sku||!day(v.last_event_date)||v.last_event_date>asOf||!day(v.promised_ship_date)||!['OPEN','PARTIAL','SHIPPED','CANCELLED','ON_HOLD'].includes(v.source_status))throw new InputError('Use matching snapshot, nonempty order/SKU identifiers, valid dates and explicit source status.');
 const k=JSON.stringify([v.channel,v.order_id,v.sku]);if(seen.has(k))throw new InputError('Duplicate channel/order/SKU. Combine source unit records explicitly.');seen.add(k);
 const ordered=count(v.ordered_units),voided=count(v.cancelled_units),shipped=count(v.shipped_units);if(!ordered||voided+shipped>ordered)throw new InputError('Cancelled plus shipped units cannot exceed ordered units; ordered units must be positive.');
 const open=ordered-voided-shipped,days=Math.round((Date.parse(v.promised_ship_date)-Date.parse(asOf))/86400000);
 const inconsistent=(v.source_status==='SHIPPED'&&open>0)||(v.source_status==='CANCELLED'&&voided!==ordered)||(v.source_status==='PARTIAL'&&(shipped===0||open===0))||(['OPEN','ON_HOLD'].includes(v.source_status)&&open===0);
 const status=inconsistent?'Source status inconsistent':open===0?'No remaining units':days<0?'Past promised ship date':days<=3?'Due within 3 days':'Open';
 totalOrdered+=ordered;totalShipped+=shipped;cancelled+=voided;pending+=open;if(inconsistent)statusMismatch++;if(open&&days<0)overdue+=open;if(open&&days>=0&&days<=3)dueThree+=open;
 return {channel:v.channel,id:v.order_id,sku:v.sku,ordered,voided,shipped,open,due:v.promised_ship_date,lastEvent:v.last_event_date,sourceStatus:v.source_status,status,days};});
 const grouped=new Map<string,{channel:string;sku:string;open:number;past:number;due:number;inconsistent:number}>();
 for(const r of rows){const k=JSON.stringify([r.channel,r.sku]),g=grouped.get(k)??{channel:r.channel,sku:r.sku,open:0,past:0,due:0,inconsistent:0};g.open+=r.open;if(r.days<0)g.past+=r.open;if(r.days>=0&&r.days<=3)g.due+=r.open;if(r.status==='Source status inconsistent')g.inconsistent++;grouped.set(k,g);}
 return {rows:rows.sort((a,b)=>Number(b.open>0)-Number(a.open>0)||a.days-b.days),groups:[...grouped.values()],pending,overdue,dueThree,statusMismatch,totalOrdered,totalShipped,cancelled};
}
