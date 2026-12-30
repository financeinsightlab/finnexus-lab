import {InputError,parseCSV,MAX_FILE_BYTES} from './business-intelligence';
export const SHOPIFY_SOURCE_HEADERS=['Name','Financial Status','Currency','Total','Created at','Lineitem quantity','Refunded Amount','Cancelled at'] as const;
export const SHOPIFY_SUMMARY_COLUMNS=['shopify_order_ref','shopify_currency','shopify_financial_status','shopify_created_date','shopify_order_total','shopify_refunded_amount','shopify_line_rows','shopify_line_quantity','shopify_cancelled'] as const;
type Order={ref:string;currency:string;status:string;created:string;total:number;refund:number|null;lineRows:number;quantity:number;cancelled:boolean};
const amount=(value:string)=>{const m=/^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(value);if(!m)throw new InputError('Use explicit nonnegative source amounts with up to two decimals and no commas.');return Number(m[1])*100+Number((m[2]??'').padEnd(2,'0'));};
const date=(value:string)=>{const d=value.slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d+'T00:00:00Z'))||new Date(d+'T00:00:00Z').toISOString().slice(0,10)!==d)throw new InputError('Invalid source order date. Use the exported order creation date.');return d;};
const qty=(value:string)=>{if(!/^\d{1,6}$/.test(value))throw new InputError('Provide the exported nonnegative integer line-item quantity.');return Number(value);};
const ident=(value:string)=>{if(!value||value.length>160)throw new InputError('A source order reference is required (max 160 characters).');return value;};
const status=(value:string)=>{if(!/^[a-zA-Z_ -]{1,50}$/.test(value))throw new InputError('Provide a valid explicit financial status from the export.');return value.toLowerCase();};
const currency=(value:string)=>{if(!/^[A-Z]{3}$/.test(value))throw new InputError('Provide the explicit three-letter store currency.');return value;};
const format=(v:number)=>{return (v/100).toFixed(2)};
const cell=(v:string|number)=>'"'+String(v).replace(/"/g,'""')+'"';
const parseHeader=(csv:string,required:readonly string[])=>{const [header,...rows]=parseCSV(csv),names=header.map(x=>x.trim().toLowerCase());if(!rows.length||required.some(k=>names.filter(x=>x===k.toLowerCase()).length!==1))throw new InputError('Provide the specified Shopify order export fields exactly once. Duplicate unrelated columns such as Phone may be ignored.');return{rows,header,indices:Object.fromEntries(required.map(k=>[k,names.indexOf(k.toLowerCase())]))};};
export function prepareShopifyOrders(csv:string){
 const {rows,header,indices}=parseHeader(csv,SHOPIFY_SOURCE_HEADERS),orders=new Map<string,Order>();let previous='',continuations=0;
 for(const row of rows){if(row.length!==header.length)throw new InputError('Shopify line column count does not match export header.');
  const get=(key:typeof SHOPIFY_SOURCE_HEADERS[number])=>row[indices[key]].trim();const rawRef=get('Name');
  const orderFields=['Financial Status','Currency','Total','Created at','Refunded Amount','Cancelled at'] as const;
  if(!rawRef&&(!previous||orderFields.some(k=>get(k))))throw new InputError('Blank order reference is allowed only on a contiguous line-item continuation with no order-level fields.');
  const ref=ident(rawRef||previous);if(!rawRef)continuations++;
  let order=orders.get(ref);if(!order){
   if(!rawRef)throw new InputError('A new order needs an explicit order reference and source totals.');
   const dateValue=date(get('Created at')),rawRefund=get('Refunded Amount'),rawCancel=get('Cancelled at');
   if(rawCancel)date(rawCancel);
   order={ref,currency:currency(get('Currency')),status:status(get('Financial Status')),created:dateValue,total:amount(get('Total')),refund:rawRefund?amount(rawRefund):null,lineRows:0,quantity:0,cancelled:!!rawCancel};orders.set(ref,order);
  }else{
   if(get('Currency')&&currency(get('Currency'))!==order.currency||get('Financial Status')&&status(get('Financial Status'))!==order.status||get('Total')&&amount(get('Total'))!==order.total||get('Created at')&&date(get('Created at'))!==order.created||get('Cancelled at')&&!order.cancelled)throw new InputError('Conflicting order-level values for a repeated order; reconcile the original export.');
   if(get('Refunded Amount')){const value=amount(get('Refunded Amount'));if(order.refund!==null&&order.refund!==value)throw new InputError('Conflicting refund amount for a repeated order.');order.refund=value;}
  }
  const quantity=qty(get('Lineitem quantity'));order.lineRows++;order.quantity+=quantity;previous=ref;
 }
 const records=[...orders.values()];const output=[SHOPIFY_SUMMARY_COLUMNS.join(','),...records.map(o=>[o.ref,o.currency,o.status,o.created,format(o.total),o.refund===null?'':format(o.refund),o.lineRows,o.quantity,o.cancelled?'marked':'not marked'].map(cell).join(','))].join('\r\n');
 if(new TextEncoder().encode(output).length>MAX_FILE_BYTES)throw new InputError('Prepared order summary exceeds 2 MB.');
 return {csv:output,orders:records.length,sourceRows:rows.length,continuations,missingRefund:records.filter(o=>o.refund===null).length};
}
export function summarizeShopifyOrders(csv:string){
 const {rows,header,indices}=parseHeader(csv,SHOPIFY_SUMMARY_COLUMNS),seen=new Set<string>();const records:Order[]=rows.map(row=>{
  if(row.length!==header.length)throw new InputError('Prepared order summary row has wrong column count.');
  const get=(key:typeof SHOPIFY_SUMMARY_COLUMNS[number])=>row[indices[key]].trim();const ref=ident(get('shopify_order_ref'));if(seen.has(ref))throw new InputError('Duplicate prepared order reference.');seen.add(ref);
  const cancelled=get('shopify_cancelled');if(!['marked','not marked'].includes(cancelled))throw new InputError('Cancellation marker must be explicit.');
  const dateValue=get('shopify_created_date');if(dateValue.length!==10)throw new InputError('Prepared date must use YYYY-MM-DD.');
  const lineRows=qty(get('shopify_line_rows'));if(lineRows<1)throw new InputError('Each prepared order needs at least one source line.');
  return {ref,currency:currency(get('shopify_currency')),status:status(get('shopify_financial_status')),created:date(dateValue),total:amount(get('shopify_order_total')),refund:get('shopify_refunded_amount')?amount(get('shopify_refunded_amount')):null,lineRows,quantity:(()=>{const v=get('shopify_line_quantity');if(!/^\d{1,10}$/.test(v))throw new InputError('Prepared line quantity is invalid.');return Number(v);})(),cancelled:cancelled==='marked'};
 });
 const groups=new Map<string,{currency:string;orders:number;total:number;knownRefund:number;missingRefund:number;cancelled:number;quantity:number}>();
 for(const r of records){const g=groups.get(r.currency)??{currency:r.currency,orders:0,total:0,knownRefund:0,missingRefund:0,cancelled:0,quantity:0};g.orders++;g.total+=r.total;if(r.refund===null)g.missingRefund++;else g.knownRefund+=r.refund;if(r.cancelled)g.cancelled++;g.quantity+=r.quantity;if(![g.total,g.knownRefund,g.quantity].every(Number.isSafeInteger))throw new InputError('Source totals exceed safe precision.');groups.set(r.currency,g);}
 return {records,groups:[...groups.values()].sort((a,b)=>a.currency.localeCompare(b.currency)),missingRefund:records.filter(x=>x.refund===null).length};
}

export const SHOPIFY_CATALOG_COLUMNS=['shopify_product_ref','shopify_product_title','shopify_product_status','shopify_product_updated_date'] as const;
export function summarizeShopifyCatalog(csv:string){
 const {rows,header,indices}=parseHeader(csv,SHOPIFY_CATALOG_COLUMNS),seen=new Set<string>();
 const records=rows.map(row=>{
  if(row.length!==header.length)throw new InputError('Shopify catalog row has wrong column count.');
  const get=(key:typeof SHOPIFY_CATALOG_COLUMNS[number])=>row[indices[key]].trim();
  const ref=get('shopify_product_ref'),title=get('shopify_product_title'),status=get('shopify_product_status'),updated=get('shopify_product_updated_date');
  if(!/^gid:\/\/shopify\/Product\/\d{1,30}$/.test(ref)||seen.has(ref)||!title||title.length>300||!/^[A-Z_]{1,40}$/.test(status)||updated.length!==10)throw new InputError('Invalid or duplicate Shopify catalog record.');
  seen.add(ref);return {ref,title,status,updated:date(updated)};
 });
 const groups=new Map<string,number>();for(const row of records)groups.set(row.status,(groups.get(row.status)??0)+1);
 return {records,groups:[...groups].sort(([a],[b])=>a.localeCompare(b))};
}
