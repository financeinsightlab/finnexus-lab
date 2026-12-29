/** Business reporting on user-provided exports; money is integer paise. No network or storage. */
export const MAX_ROWS = 5000;
export const MAX_FILE_BYTES = 2_000_000;
const DAY = 86_400_000;
export const INVOICE_HEADERS = ['invoice_id','customer','project','invoice_date','due_date','amount','paid_to_date','direct_cost'] as const;
export const EXPENSE_HEADERS = ['expense_id','date','category','amount'] as const;
export const FORECAST_HEADERS = ['week','expected_receipts','expected_payments'] as const;
export const ECOM_HEADERS = ['order_id','channel','sku','order_date','gross_sales','discounts','refunds','marketplace_fees','shipping_cost','ad_cost','net_cogs','expected_settlement','received_settlement'] as const;
export const DEMO_INVOICES = [
  INVOICE_HEADERS.join(','),
  'KA-001,Northstar Studio,Website,2026-11-03,2026-11-18,85000,40000,34000',
  'KA-002,Elm Retail,Reporting,2026-12-02,2026-12-16,60000,20000,18000',
  'KA-003,Coral Works,Campaign,2026-12-05,2027-01-05,48000,0,18000',
  'KA-004,Northstar Studio,Support,2026-12-10,2026-12-24,35000,35000,12000',
  'KA-005,Blue Peak,Research,2026-12-12,2026-12-22,25000,5000,29000',
  'KA-006,Elm Retail,Analysis,2026-12-20,2027-01-12,42000,42000,15000'
].join('\n');
export const DEMO_EXPENSES = [
  EXPENSE_HEADERS.join(','),
  'EX-01,2026-12-01,Rent,12000','EX-02,2026-12-10,Software,6000',
  'EX-03,2026-12-15,Administration,8500','EX-04,2026-11-15,Rent,12000'
].join('\n');
export const DEMO_FORECAST = [FORECAST_HEADERS.join(','), ...Array.from({length:13},(_,i)=>[i+1,[35000,45000,12000,48000][i%4],[28000,40000,24000,30000][i%4]].join(','))].join('\n');
export const DEMO_ECOM = [
  ECOM_HEADERS.join(','),
  'E-001,Marketplace A,SKU-101,2026-12-01,12000,400,0,1600,800,950,4200,9200,8000',
  'E-002,Marketplace A,SKU-102,2026-12-02,7500,500,2500,900,650,1200,2200,2950,2950',
  'E-003,Own store,SKU-101,2026-12-08,9200,200,0,350,500,600,3200,8150,8150',
  'E-004,Marketplace B,SKU-103,2026-12-15,11000,1000,8000,900,500,950,1200,600,0',
  'E-005,Own store,SKU-102,2026-12-21,10000,0,0,200,400,500,4000,9400,9400'
].join('\n');

export class InputError extends Error {}
/** Supports UTF-8 BOM, CRLF, escaped quotes and quoted line breaks. Malformed data never silently becomes zero. */
export function parseCSV(source: string): string[][] {
  if (source.length > MAX_FILE_BYTES) throw new InputError('File exceeds the 2 MB limit.');
  const input = source.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false, closed = false;
  const pushField = () => { row.push(field.trim()); field = ''; closed = false; };
  const pushRow = () => {
    pushField();
    if (row.some(v => v !== '')) rows.push(row);
    if (rows.length > MAX_ROWS + 1) throw new InputError('At most 5,000 data rows per file.');
    row = [];
  };
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c === '"') {
        if (input[i + 1] === '"') { field += '"'; i++; }
        else { quoted = false; closed = true; }
      } else field += c;
      continue;
    }
    if (c === ',') pushField();
    else if (c === '\n' || c === '\r') { if (c === '\r' && input[i+1] === '\n') i++; pushRow(); }
    else if (c === '"' && !field && !closed) quoted = true;
    else {
      if (closed && c !== ' ' && c !== '\t') throw new InputError('Unexpected text after closing quote in CSV.');
      if (c === '"') throw new InputError('Unexpected quote in CSV.');
      field += c;
    }
  }
  if (quoted) throw new InputError('Unclosed quote in CSV.');
  if (field !== '' || row.length || closed) pushRow();
  if (!rows.length) throw new InputError('File is empty. Include the template header.');
  return rows;
}
type Fields = Record<string,string>;
function records(source: string, headers: readonly string[], name: string): Fields[] {
  const [header,...body] = parseCSV(source);
  const normalized = header.map(v=>v.toLowerCase());
  if (new Set(normalized).size !== normalized.length) throw new InputError(name + ': duplicate column headings.');
  const missing = headers.filter(h=>!normalized.includes(h));
  if (missing.length) throw new InputError(name + ': missing fields: ' + missing.join(', '));
  return body.map((r,i)=>{
    if (r.length !== normalized.length) throw new InputError(name + ' row ' + (i+2) + ': column count does not match header.');
    return Object.fromEntries(headers.map(h=>[h,r[normalized.indexOf(h)]]));
  });
}
function required(s: string, name: string) {
  if (!s || s.length>200) throw new InputError(name + ': required, maximum 200 characters.');
  return s;
}
export function parseMoney(s: string, name = 'Amount', signed = false): number {
  const value = s.trim();
  const match = /^(-?)(\d{1,9})(?:\.(\d{1,2}))?$/.exec(value);
  if (!match || (!signed && match[1])) throw new InputError(name + ': enter a valid ' + (signed ? '' : 'nonnegative ') + 'INR amount, without symbols or commas, max 2 decimals.');
  return (Number(match[2])*100 + Number((match[3]??'').padEnd(2,'0'))) * (match[1] ? -1 : 1);
}
export const money = (paise: number) => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(paise/100);
function iso(s:string, name:string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(Date.parse(s)) || new Date(s).toISOString().slice(0,10)!==s) throw new InputError(name + ': use a valid YYYY-MM-DD date.');
  return s;
}
function days(a:string,b:string) { return Math.round((Date.parse(a)-Date.parse(b))/DAY); }
function unique(set:Set<string>, id:string, name:string) {
  if (set.has(id.toLowerCase())) throw new InputError(name + ': duplicate ID (' + id + '). Remove duplicate and retry.');
  set.add(id.toLowerCase());
}
export type Invoice = { id:string; customer:string; project:string; date:string; due:string; amount:number; paid:number; cost:number };
export type Expense = { id:string; date:string; category:string; amount:number };
export type AgeBucket = 'Not due'|'1–30'|'31–60'|'61–90'|'90+';
export function readInvoices(source:string): Invoice[] {
  const seen = new Set<string>();
  return records(source,INVOICE_HEADERS,'Invoices').map((r,i)=>{
    const ctx='Invoice row '+(i+2);
    const id=required(r.invoice_id,ctx+' ID'); unique(seen,id,ctx);
    const date=iso(r.invoice_date,ctx+' date'), due=iso(r.due_date,ctx+' due date');
    if (due<date) throw new InputError(ctx+': due date is before invoice date.');
    const amount=parseMoney(r.amount,ctx+' amount'), paid=parseMoney(r.paid_to_date,ctx+' paid to date'), cost=parseMoney(r.direct_cost,ctx+' direct cost');
    if (paid>amount) throw new InputError(ctx+': paid exceeds invoice amount; reconcile credit or overpayment separately.');
    return {id,customer:required(r.customer,ctx+' customer'),project:required(r.project,ctx+' project'),date,due,amount,paid,cost};
  });
}
export function readExpenses(source:string): Expense[] {
  const seen=new Set<string>();
  return records(source,EXPENSE_HEADERS,'Expenses').map((r,i)=>{
    const ctx='Expense row '+(i+2), id=required(r.expense_id,ctx+' ID'); unique(seen,id,ctx);
    return {id,date:iso(r.date,ctx+' date'),category:required(r.category,ctx+' category'),amount:parseMoney(r.amount,ctx+' amount')};
  });
}
export function analyzeCash(invoices:Invoice[], expenses:Expense[], start:string, asOf:string) {
  iso(start,'Period start'); iso(asOf,'As-of date');
  if (start>asOf) throw new InputError('Period start must not be after as-of date.');
  if (invoices.some(r=>r.date>asOf) || expenses.some(r=>r.date>asOf)) throw new InputError('Export contains transactions after the as-of date. Export a matching snapshot or change the date.');
  const period=invoices.filter(r=>r.date>=start);
  const overhead=expenses.filter(r=>r.date>=start).reduce((s,r)=>s+r.amount,0);
  const revenue=period.reduce((s,r)=>s+r.amount,0), directCost=period.reduce((s,r)=>s+r.cost,0);
  const contribution=revenue-directCost, operatingResult=contribution-overhead;
  const outstanding=invoices.reduce((s,r)=>s+r.amount-r.paid,0);
  const aging:Record<AgeBucket,number>={'Not due':0,'1–30':0,'31–60':0,'61–90':0,'90+':0};
  const receivables=invoices.filter(x=>x.amount>x.paid).map(r=>{
    const overdueDays=Math.max(0,days(asOf,r.due));
    const bucket:AgeBucket=overdueDays===0?'Not due':overdueDays<=30?'1–30':overdueDays<=60?'31–60':overdueDays<=90?'61–90':'90+';
    const open=r.amount-r.paid;
    aging[bucket]+=open;
    return {...r,open,overdueDays,bucket};
  }).sort((a,b)=>b.overdueDays-a.overdueDays||b.open-a.open);
  const overdue=outstanding-aging['Not due'];
  const byCustomer=new Map<string,{customer:string;revenue:number;cost:number;profit:number;outstanding:number}>();
  for(const r of invoices){
    const key=r.customer.toLowerCase(), entry=byCustomer.get(key)??{customer:r.customer,revenue:0,cost:0,profit:0,outstanding:0};
    if(r.date>=start){entry.revenue+=r.amount;entry.cost+=r.cost;entry.profit+=r.amount-r.cost;}
    entry.outstanding+=r.amount-r.paid;byCustomer.set(key,entry);
  }
  return {start,asOf,revenue,directCost,contribution,overhead,operatingResult,outstanding,overdue,aging,receivables,customers:[...byCustomer.values()].sort((a,b)=>b.revenue-a.revenue),periodInvoiceCount:period.length,lossProjects:period.filter(r=>r.cost>r.amount).map(r=>({...r,profit:r.amount-r.cost}))};
}
export type CashReport=ReturnType<typeof analyzeCash>;
export function readForecast(source:string, opening:string) {
  const rows=records(source,FORECAST_HEADERS,'Forecast');
  if (rows.length!==13) throw new InputError('Forecast requires exactly 13 weeks with explicit receipt and payment assumptions.');
  let balance=parseMoney(opening,'Opening cash',true);
  const unsorted=rows.map((r,i)=>{
    if (!/^(?:[1-9]|1[0-3])$/.test(r.week)) throw new InputError('Forecast row '+(i+2)+': week must be 1–13.');
    return {week:Number(r.week),receipts:parseMoney(r.expected_receipts,'Expected receipts'),payments:parseMoney(r.expected_payments,'Expected payments')};
  }).sort((a,b)=>a.week-b.week);
  return unsorted.map((r,i)=>{
    if(r.week!==i+1) throw new InputError('Forecast has missing or duplicate weeks.');
    const open=balance; balance+=r.receipts-r.payments;
    return {...r,open,close:balance};
  });
}
/** Single currency, order-level reports. Settlement timing differences flagged, never declared losses. */
export function analyzeEcommerce(source:string,start:string,asOf:string) {
  iso(start,'Period start'); iso(asOf,'As-of date');
  if(start>asOf) throw new InputError('Period start must not be after as-of date.');
  const seen=new Set<string>();
  const rows=records(source,ECOM_HEADERS,'Orders').map((r,i)=>{
    const ctx='Order row '+(i+2), id=required(r.order_id,ctx+' ID'), channel=required(r.channel,ctx+' channel'), sku=required(r.sku,ctx+' SKU');
    unique(seen,channel+'|'+id,ctx);
    const date=iso(r.order_date,ctx+' date');
    if(date>asOf) throw new InputError(ctx+': order after as-of date.');
    const gross=parseMoney(r.gross_sales,ctx+' gross sales'), discount=parseMoney(r.discounts,ctx+' discounts'), refund=parseMoney(r.refunds,ctx+' refunds');
    if(discount+refund>gross) throw new InputError(ctx+': discounts and refunds exceed gross sales.');
    const fees=parseMoney(r.marketplace_fees,ctx+' fees'),shipping=parseMoney(r.shipping_cost,ctx+' shipping'),ads=parseMoney(r.ad_cost,ctx+' ad cost'),cogs=parseMoney(r.net_cogs,ctx+' net COGS');
    const expected=parseMoney(r.expected_settlement,ctx+' expected settlement'),received=parseMoney(r.received_settlement,ctx+' received settlement');
    const net=gross-discount-refund, profit=net-fees-shipping-ads-cogs;
    return {id,channel,sku,date,gross,discount,refund,net,fees,shipping,ads,cogs,profit,expected,received,difference:expected-received};
  }).filter(r=>r.date>=start);
  const totals=rows.reduce((s,r)=>({gross:s.gross+r.gross,discount:s.discount+r.discount,refund:s.refund+r.refund,net:s.net+r.net,fees:s.fees+r.fees,shipping:s.shipping+r.shipping,ads:s.ads+r.ads,cogs:s.cogs+r.cogs,profit:s.profit+r.profit,expected:s.expected+r.expected,received:s.received+r.received,difference:s.difference+r.difference}),{gross:0,discount:0,refund:0,net:0,fees:0,shipping:0,ads:0,cogs:0,profit:0,expected:0,received:0,difference:0});
  const grouped=new Map<string,{channel:string;sku:string;net:number;profit:number;refund:number;difference:number;orders:number}>();
  for(const r of rows){const key=JSON.stringify([r.channel,r.sku]);const g=grouped.get(key)??{channel:r.channel,sku:r.sku,net:0,profit:0,refund:0,difference:0,orders:0};g.net+=r.net;g.profit+=r.profit;g.refund+=r.refund;g.difference+=r.difference;g.orders++;grouped.set(key,g);}
  return {start,asOf,rows,totals,groups:[...grouped.values()].sort((a,b)=>a.profit-b.profit),exceptions:rows.filter(r=>r.difference!==0||r.profit<0).sort((a,b)=>Math.abs(b.difference)-Math.abs(a.difference))};
}
export type EcomReport=ReturnType<typeof analyzeEcommerce>;
/** Spreadsheet formula injection protection for untrusted text fields, without turning numeric negatives into text. */
export function csvCell(value:string|number):string {
  let s=String(value);
  if(typeof value==='string' && /^\s*[=+\-@\t\r]/.test(s)) s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
}
export function toCSV(rows:(string|number)[][]):string { return rows.map(r=>r.map(csvCell).join(',')).join('\r\n'); }
