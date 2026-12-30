import { InputError, parseMoney, parseCSV, readInvoices, type Invoice, type Expense } from './business-intelligence';
import { payableReport } from './business-planning';
const DAY=86_400_000;
const ratio=(a:number,b:number)=>b>0?Number((a/b*100).toFixed(2)):null;
const day=(s:string)=>{const d=Date.parse(s);if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==s)throw new InputError('Enter a valid YYYY-MM-DD date.');return d;};
/** Actual invoiced revenue/costs, never historical cash collections inferred from current paid-to-date. */
export function monthlyFinancialTrend(invoices:Invoice[],expenses:Expense[],asOf:string){
 const cutoff=day(asOf);
 if(invoices.some(x=>day(x.date)>cutoff)||expenses.some(x=>day(x.date)>cutoff))throw new InputError('Source contains transactions after the snapshot.');
 const groups=new Map<string,{month:string;revenue:number;cost:number;expense:number;invoices:number}>();
 const get=(date:string)=>{const month=date.slice(0,7),r=groups.get(month)??{month,revenue:0,cost:0,expense:0,invoices:0};groups.set(month,r);return r;};
 for(const inv of invoices){const r=get(inv.date);r.revenue+=inv.amount;r.cost+=inv.cost;r.invoices++;}
 for(const e of expenses)get(e.date).expense+=e.amount;
 return [...groups.values()].sort((a,b)=>a.month.localeCompare(b.month)).map((r,i,all)=>{
  const prev=all[i-1],priorMonth=new Date(Date.UTC(Number(r.month.slice(0,4)),Number(r.month.slice(5,7))-2,1)).toISOString().slice(0,7);
  const comparable=prev&&prev.month===priorMonth&&r.month!==asOf.slice(0,7);
  const operating=r.revenue-r.cost-r.expense;
  return {...r,gross:r.revenue-r.cost,operating,margin:ratio(operating,r.revenue),revenueChange:comparable?ratio(r.revenue-prev.revenue,prev.revenue):null,profitChange:comparable?operating-(prev.revenue-prev.cost-prev.expense):null,partial:r.month===asOf.slice(0,7)};
 });
}
export type CashAssumptions={opening:string;weeklyOtherReceipts:string;weeklyOtherPayments:string;collectionPercent:string;delayDays:string};
const percentage=(s:string)=>{if(!/^\d{1,3}(?:\.\d{1,2})?$/.test(s)||Number(s)>100)throw new InputError('Collection rate must be between 0 and 100%.');return Number(s)/100;};
const days=(s:string)=>{if(!/^\d{1,3}$/.test(s)||Number(s)>90)throw new InputError('Collection delay must be 0–90 whole days.');return Number(s);};
/** Due-date projection, never bank cash or guaranteed receipts. All overdue open items start tomorrow; delay applies to collections only. */
export function dueDateForecast(invoiceCsv:string,billCsv:string,asOf:string,input:CashAssumptions,horizon:number=13){
 if(![4,13,26].includes(horizon))throw new InputError('Forecast horizon must be 4, 13 or 26 weeks.');
 const cutoff=day(asOf);const invoices=readInvoices(invoiceCsv);if(invoices.some(x=>day(x.date)>cutoff))throw new InputError('Invoice snapshot includes future invoices.');
 const bills=payableReport(billCsv,asOf).rows;
 const opening=parseMoney(input.opening,'Opening cash',true),otherIn=parseMoney(input.weeklyOtherReceipts,'Other weekly receipts'),otherOut=parseMoney(input.weeklyOtherPayments,'Other weekly payments'),collection=percentage(input.collectionPercent),delay=days(input.delayDays);
 const snapshots=Array.from({length:horizon},(_,i)=>({week:i+1,start:new Date(cutoff+(i*7+1)*DAY).toISOString().slice(0,10),end:new Date(cutoff+(i+1)*7*DAY).toISOString().slice(0,10),receipts:0,payments:0}));
 let excludedReceivables=0,excludedPayables=0,uncollected=0;
 for(const x of invoices){const balance=x.amount-x.paid;if(balance<=0)continue;const expected=Math.round(balance*collection);uncollected+=balance-expected;const due=Math.max(cutoff+DAY,day(x.due))+delay*DAY;const week=Math.floor((due-cutoff-DAY)/(7*DAY));if(week>=horizon)excludedReceivables+=expected;else snapshots[week].receipts+=expected;}
 for(const x of bills){const due=Math.max(cutoff+DAY,day(x.due));const week=Math.floor((due-cutoff-DAY)/(7*DAY));if(week>=horizon)excludedPayables+=x.balance;else snapshots[week].payments+=x.balance;}
 let balance=opening;const rows=snapshots.map(w=>{const startCash=balance;balance+=w.receipts+otherIn-w.payments-otherOut;return {...w,opening:startCash,otherIn,otherOut,closing:balance};});
 return {rows,opening,closing:balance,minimum:Math.min(opening,...rows.map(x=>x.closing)),shortfallWeeks:rows.filter(x=>x.closing<0).length,excludedReceivables,excludedPayables,uncollected};
}
export const LIQUIDITY_COLUMNS=['period','current_assets','inventory','current_liabilities','total_assets','total_liabilities','equity'] as const;
export function liquiditySnapshots(csv:string){
 const [headers,...data]=parseCSV(csv);const missing=LIQUIDITY_COLUMNS.filter(k=>!headers.includes(k));if(missing.length)throw new InputError('Missing '+missing.join(', '));if(!data.length)throw new InputError('Provide balance snapshots.');
 const seen=new Set<string>();return data.map(row=>{
  if(row.length!==headers.length)throw new InputError('Liquidity snapshot column counts must match.');
  const get=(field:string)=>row[headers.indexOf(field)],period=get('period');
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||seen.has(period))throw new InputError('Use unique YYYY-MM periods.');seen.add(period);
  const ca=parseMoney(get('current_assets'),'Current assets'),inventory=parseMoney(get('inventory'),'Inventory'),cl=parseMoney(get('current_liabilities'),'Current liabilities'),assets=parseMoney(get('total_assets'),'Total assets'),liabilities=parseMoney(get('total_liabilities'),'Total liabilities'),equity=parseMoney(get('equity'),'Equity',true);
  if(inventory>ca||ca>assets||cl>liabilities)throw new InputError('Classified balances must reconcile to their parent categories.');
  return {period,workingCapital:ca-cl,current:cl?Number((ca/cl).toFixed(2)):null,quick:cl?Number(((ca-inventory)/cl).toFixed(2)):null,liabilityAssets:ratio(liabilities,assets),balanceDifference:assets-liabilities-equity};
 }).sort((a,b)=>a.period.localeCompare(b.period));
}
export const CASH_LEDGER_COLUMNS=['transaction_id','date','direction','category','amount'] as const;
export function actualCashLedger(csv:string,asOf:string){
 const cutoff=day(asOf),[headers,...data]=parseCSV(csv);const missing=CASH_LEDGER_COLUMNS.filter(k=>!headers.includes(k));if(missing.length)throw new InputError('Missing '+missing.join(', '));if(!data.length)throw new InputError('Provide actual cash movements.');const seen=new Set<string>();const monthly=new Map<string,{month:string;receipts:number;payments:number}>();
 const rows=data.map(row=>{if(row.length!==headers.length)throw new InputError('Cash ledger column count mismatch.');const get=(f:string)=>row[headers.indexOf(f)],id=get('transaction_id'),date=get('date'),direction=get('direction').toLowerCase(),category=get('category');if(!id||!category||seen.has(id.toLowerCase()))throw new InputError('Cash ledger requires unique transaction IDs and categories.');seen.add(id.toLowerCase());if(day(date)>cutoff||!['receipt','payment'].includes(direction))throw new InputError('Invalid date or direction; use receipt/payment, as-of snapshot only.');const amount=parseMoney(get('amount'),'Cash movement');const month=date.slice(0,7),r=monthly.get(month)??{month,receipts:0,payments:0};if(direction==='receipt')r.receipts+=amount;else r.payments+=amount;monthly.set(month,r);return {id,date,direction,category,amount};});
 return {rows,monthly:[...monthly.values()].sort((a,b)=>a.month.localeCompare(b.month)).map(x=>({...x,net:x.receipts-x.payments}))};
}
