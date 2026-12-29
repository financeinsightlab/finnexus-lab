import {InputError,parseCSV,parseMoney} from './business-intelligence';
export const INVENTORY_AGE_COLUMNS=['sku','channel','lot_id','receipt_date','snapshot_date','units_remaining','unit_cost_inr'] as const;
const day=86400000;
function date(v:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw new InputError('Use valid YYYY-MM-DD dates.');return Date.parse(v);}
const ageBucket=(age:number)=>age<=30?'0–30 days':age<=60?'31–60 days':age<=90?'61–90 days':'91+ days';
const ref=(v:string)=>{if(!v||v.length>160)throw new InputError('SKU, channel and lot ID must be supplied.');return v;};
export function inventoryAgeReport(csv:string,asOf:string){
 const timestamp=date(asOf),[head,...body]=parseCSV(csv);if(new Set(head).size!==head.length||INVENTORY_AGE_COLUMNS.some(c=>!head.includes(c)))throw new InputError('Use the supplied inventory lot snapshot template.');
 if(!body.length)throw new InputError('Provide dated inventory lots.');
 const seen=new Set<string>(),rows=body.map(row=>{if(row.length!==head.length)throw new InputError('Inventory lot row column count mismatch.');const r=Object.fromEntries(INVENTORY_AGE_COLUMNS.map(c=>[c,row[head.indexOf(c)]])),sku=ref(r.sku),channel=ref(r.channel),id=ref(r.lot_id),received=date(r.receipt_date);
  if(r.snapshot_date!==asOf||received>timestamp)throw new InputError('Each lot requires receipt date on or before the selected snapshot and the same snapshot date.');
  const k=JSON.stringify([sku,channel,id]);if(seen.has(k))throw new InputError('Duplicate inventory lot within SKU/channel.');seen.add(k);
  if(!/^\d{1,8}$/.test(r.units_remaining)||Number(r.units_remaining)>10000000)throw new InputError('Use nonnegative integer units remaining.');
  const units=Number(r.units_remaining),cost=parseMoney(r.unit_cost_inr,'Unit cost'),value=units*cost;if(!Number.isSafeInteger(value)||value>Number.MAX_SAFE_INTEGER/5000)throw new InputError('Stock value exceeds calculation limits.');
  const age=Math.floor((timestamp-received)/day);return {sku,channel,id,received:r.receipt_date,age,bucket:ageBucket(age),units,cost,value};
 }).filter(r=>r.units>0);
 const buckets=['0–30 days','31–60 days','61–90 days','91+ days'].map(bucket=>({bucket,units:rows.filter(r=>r.bucket===bucket).reduce((s,r)=>s+r.units,0),value:rows.filter(r=>r.bucket===bucket).reduce((s,r)=>s+r.value,0)}));
 const totalValue=buckets.reduce((s,r)=>s+r.value,0),totalUnits=buckets.reduce((s,r)=>s+r.units,0),aged=buckets[3];
 if(!Number.isSafeInteger(totalUnits)||!Number.isSafeInteger(totalValue))throw new InputError('Inventory totals exceed exact numeric limits.');
 return {rows:rows.sort((a,b)=>b.age-a.age||b.value-a.value),buckets,totalValue,totalUnits,aged,zeroLots:body.length-rows.length};
}
