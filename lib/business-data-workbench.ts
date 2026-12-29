import { parseCSV, toCSV, InputError, INVOICE_HEADERS, EXPENSE_HEADERS, ECOM_HEADERS, analyzeCash, analyzeEcommerce, readInvoices, readExpenses, money, parseMoney } from './business-intelligence';
import { BUDGET_COLUMNS, PAYABLE_COLUMNS, CUSTOMER_COLUMNS, INVENTORY_COLUMNS, budgetReport, payableReport, customerReport, inventoryReport } from './business-planning';
export type LocalDataset={name:string;csv:string};
export type DatasetSchema='invoice'|'expense'|'orders'|'budget'|'payables'|'customers'|'inventory'|'statement';
const STATEMENT_COLUMNS=['period','account','section','amount'] as const;
export const SCHEMAS:{id:DatasetSchema;title:string;columns:readonly string[]}[]=[
  {id:'invoice',title:'Invoices and receivables',columns:INVOICE_HEADERS},
  {id:'expense',title:'Operating expenses',columns:EXPENSE_HEADERS},
  {id:'orders',title:'Order and settlement economics',columns:ECOM_HEADERS},
  {id:'budget',title:'Budget and actuals',columns:BUDGET_COLUMNS},
  {id:'payables',title:'Supplier bills',columns:PAYABLE_COLUMNS},
  {id:'customers',title:'Customer orders and acquisition',columns:CUSTOMER_COLUMNS},
  {id:'inventory',title:'Inventory and sales velocity',columns:INVENTORY_COLUMNS},
  {id:'statement',title:'Mapped financial statement',columns:STATEMENT_COLUMNS},
];
export function normalizeHeaders(text:string){
  const [header,...rows]=parseCSV(text);
  const names=header.map(x=>x.trim().toLowerCase().replace(/[\s-]+/g,'_'));
  if(names.some(x=>!x)||new Set(names).size!==names.length)throw new InputError('Every column needs a unique name.');
  if(rows.some(r=>r.length!==names.length))throw new InputError('Some rows do not match the header column count.');
  // toCSV shields formula-like text, so use a separate raw data serializer while normalizing input, not exporting results.
  const cell=(x:string)=>'"'+x.replace(/"/g,'""')+'"';
  return {header:names,csv:[names,...rows].map(row=>row.map(cell).join(',')).join('\r\n'),rows:rows.length};
}
export function identifyDataset(csv:string){const data=normalizeHeaders(csv);return {columns:data.header,rows:data.rows,compatibility:SCHEMAS.map(s=>({id:s.id,title:s.title,missing:s.columns.filter(k=>!data.header.includes(k))}))};}
export function mappedStatement(csv:string){
  const data=normalizeHeaders(csv);const [h,...rows]=parseCSV(data.csv),missing=STATEMENT_COLUMNS.filter(k=>!h.includes(k));if(missing.length)throw new InputError('Missing '+missing.join(', '));
  if(!rows.length)throw new InputError('Provide statement lines.');
  const kinds=['revenue','cogs','operating_expense','other_income','interest','tax','assets','liabilities','equity'];
  const buckets=new Map<string,Record<string,number>>(),seen=new Set<string>();
  for(const r of rows){const m=r[h.indexOf('period')],a=r[h.indexOf('account')],s=r[h.indexOf('section')].toLowerCase(),value=r[h.indexOf('amount')];
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)||!a||!kinds.includes(s))throw new InputError('Statement requires YYYY-MM, account, and a supported section.');
    const key=JSON.stringify([m,a.toLowerCase(),s]);if(seen.has(key))throw new InputError('Duplicate statement account/period.');seen.add(key);
    const g=buckets.get(m)??{};g[s]=(g[s]??0)+parseMoney(value,'Statement amount',s==='equity'||s==='other_income');buckets.set(m,g);
  }
  return [...buckets].sort((a,b)=>a[0].localeCompare(b[0])).map(([period,g])=>{
    const complete=(keys:string[])=>keys.every(k=>Object.prototype.hasOwnProperty.call(g,k));
    const gross=complete(['revenue','cogs'])?g.revenue-g.cogs:null;
    const operating=gross!==null&&complete(['operating_expense'])?gross-g.operating_expense:null;
    const pretax=operating!==null&&complete(['other_income','interest'])?operating+g.other_income-g.interest:null;
    const net=pretax!==null&&complete(['tax'])?pretax-g.tax:null;
    const balance=complete(['assets','liabilities','equity'])?g.assets-g.liabilities-g.equity:null;
    return {period,gross,operating,net,balance,missing:kinds.filter(k=>!complete([k]))};
  });
}
export type ReportTable={id:string;title:string;columns:string[];rows:(string|number)[][]};
export type WorkbookResult={id:string;title:string;metrics:[string,string][];columns:string[];rows:(string|number)[][];note:string;actions?:string[];details?:ReportTable[]};
const n=(v:number)=>v/100;
const show=(v:number|null)=>v===null?'Missing inputs':money(v);
export function calculateConnected(data:Partial<Record<DatasetSchema,string>>,start:string,asOf:string):{reports:WorkbookResult[];errors:string[]}{
  const reports:WorkbookResult[]=[],errors:string[]=[];
  const run=(label:string,fn:()=>WorkbookResult)=>{try{reports.push(fn())}catch(e){errors.push(label+': '+(e instanceof Error?e.message:'Invalid data.'));}};
  const norm=(key:DatasetSchema)=>normalizeHeaders(data[key]!).csv;
  if(data.invoice&&data.expense)run('Cash and profit',()=>{const r=analyzeCash(readInvoices(norm('invoice')),readExpenses(norm('expense')),start,asOf);return{id:'cash',title:'Cash, contribution & collections',metrics:[['Revenue',money(r.revenue)],['Operating contribution',money(r.operatingResult)],['Receivables',money(r.outstanding)],['Overdue',money(r.overdue)]],columns:['Customer','Period revenue INR','Direct cost INR','Contribution INR','Open INR'],rows:r.customers.map(x=>[x.customer,n(x.revenue),n(x.cost),n(x.profit),n(x.outstanding)]),note:'Historical unpaid invoices included; supplied period costs only.',actions:[...(r.overdue>0?['Review '+money(r.overdue)+' in overdue invoices, starting with the oldest balances.']:[]),...(r.lossProjects.length?['Review '+r.lossProjects.length+' invoice(s) where supplied direct costs exceed revenue.']:[]),...(r.operatingResult<0?['Review overhead and direct costs: supplied period operating contribution is negative.']:[])],details:[{id:'aging',title:'Receivables aging',columns:['Age bucket','Open amount INR'],rows:Object.entries(r.aging).map(([bucket,value])=>[bucket,n(value)])},{id:'collections',title:'Invoice-level collection queue',columns:['Invoice','Customer','Project','Due date','Open INR','Days overdue','Age bucket'],rows:r.receivables.map(x=>[x.id,x.customer,x.project,x.due,n(x.open),x.overdueDays,x.bucket])},{id:'negative-contribution',title:'Negative-contribution invoices',columns:['Invoice','Customer','Project','Revenue INR','Direct cost INR','Contribution INR'],rows:r.lossProjects.map(x=>[x.id,x.customer,x.project,n(x.amount),n(x.cost),n(x.profit)])}]}});
  if(data.orders)run('Order profit',()=>{const r=analyzeEcommerce(norm('orders'),start,asOf);return{id:'orders',title:'Order profit & settlement exceptions',metrics:[['Net sales',money(r.totals.net)],['Contribution',money(r.totals.profit)],['Difference',money(r.totals.difference)],['Exceptions',String(r.exceptions.length)]],columns:['Order','Channel','SKU','Contribution INR','Expected INR','Received INR','Difference INR'],rows:r.exceptions.map(x=>[x.id,x.channel,x.sku,n(x.profit),n(x.expected),n(x.received),n(x.difference)]),note:'A difference may reflect settlement timing or another reconciliation item; not confirmed loss.',actions:[...(r.exceptions.some(x=>x.difference!==0)?['Reconcile '+r.exceptions.filter(x=>x.difference!==0).length+' order settlement difference(s) against payout dates and adjustments.']:[]),...(r.groups.some(x=>x.profit<0)?['Review negative-contribution SKU/channel combinations before changing prices or ad spend.']:[])],details:[{id:'sku-channel',title:'SKU and channel profitability',columns:['Channel','SKU','Orders','Net sales INR','Contribution INR','Refunds INR','Settlement difference INR'],rows:r.groups.map(x=>[x.channel,x.sku,x.orders,n(x.net),n(x.profit),n(x.refund),n(x.difference)])},{id:'order-detail',title:'All supplied period orders',columns:['Order','Channel','SKU','Date','Net sales INR','Fees INR','Shipping INR','Ads INR','COGS INR','Contribution INR','Expected INR','Received INR'],rows:r.rows.map(x=>[x.id,x.channel,x.sku,x.date,n(x.net),n(x.fees),n(x.shipping),n(x.ads),n(x.cogs),n(x.profit),n(x.expected),n(x.received)])}]}});
  if(data.budget)run('Budget variance',()=>{const r=budgetReport(norm('budget'));return{id:'budget',title:'Budget, actuals & variance',metrics:[['Actual revenue',money(r.totals.actualRevenue)],['Actual result',money(r.totals.actualProfit)],['Budget result',money(r.totals.budgetProfit)],['Favorable variance',money(r.totals.variance)]],columns:['Month','Budget result INR','Actual result INR','Favorable variance INR'],rows:r.monthly.map(x=>[x.month,n(x.budgetProfit),n(x.actualProfit),n(x.variance)]),note:'Uses every supplied monthly period, not the dated transaction filter.',actions:r.monthly.filter(x=>x.variance<0).length?['Review '+r.monthly.filter(x=>x.variance<0).length+' month(s) with unfavorable actual-versus-budget results.']:[]}});
  if(data.payables)run('Payables',()=>{const r=payableReport(norm('payables'),asOf);return{id:'payables',title:'Supplier payment exposure',metrics:[['Open bills',String(r.rows.length)],['Total payable',money(r.total)],['Overdue',money(r.overdue)],['Due in next 30 days',money(r.next30)]],columns:['Bill','Vendor','Due','Open INR','Days overdue'],rows:r.rows.map(x=>[x.id,x.vendor,x.due,n(x.balance),x.overdueDays]),note:'Validate the as-of snapshot before making payment decisions.',actions:[...(r.overdue>0?['Review '+money(r.overdue)+' overdue supplier balances and confirm payment priorities.']:[]),...(r.next30>0?['Include '+money(r.next30)+' due in the next 30 days when planning cash.']:[])]}});
  if(data.customers)run('Customer analytics',()=>{const r=customerReport(norm('customers'));return{id:'customers',title:'Observed cohorts & repeat economics',metrics:[['Customers',String(r.customers.length)],['Repeat customers',String(r.repeat)],['Observed sales',money(r.totalNet)],['Contribution',money(r.totalContribution)]],columns:['Cohort','Customers','Repeat customers','Observed net INR','Contribution INR','Acquisition INR'],rows:r.cohorts.map(x=>[x.month,x.customers,x.repeat,n(x.net),n(x.contribution),n(x.acquisition)]),note:'First observed order cohorts; complete customer history is needed to estimate lifetime value.'}});
  if(data.inventory)run('Inventory',()=>{const r=inventoryReport(norm('inventory'));return{id:'inventory',title:'Stock valuation & reorder indicators',metrics:[['Stock value',money(r.totalValue)],['Below reorder point',String(r.shortages)],['No sales',String(r.noSales)],['SKU/channel combinations',String(r.rows.length)]],columns:['SKU','Channel','Units','Stock INR','Stock days','Reorder point','Shortfall'],rows:r.rows.map(x=>[x.sku,x.channel,x.stock,n(x.stockValue),x.daysStock===null?'N/A':Number(x.daysStock.toFixed(1)),x.reorder,x.shortfall]),note:'Historical velocity × supplied lead time plus safety stock; not a prediction.',actions:[...(r.shortages?['Review '+r.shortages+' SKU/channel combinations below their supplied reorder point.']:[]),...(r.noSales?['Investigate '+r.noSales+' SKU/channel combinations with no supplied sales.']:[])]}});
  if(data.statement)run('Mapped statements',()=>{const r=mappedStatement(norm('statement')),last=r.at(-1)!;return{id:'statement',title:'Financial statement bridge & balance check',metrics:[['Period',last.period],['Gross result',show(last.gross)],['Operating result',show(last.operating)],['Net result',show(last.net)]],columns:['Period','Gross INR','Operating INR','Net INR','Assets minus liabilities/equity INR','Missing sections'],rows:r.map(x=>[x.period,x.gross===null?'Missing':n(x.gross),x.operating===null?'Missing':n(x.operating),x.net===null?'Missing':n(x.net),x.balance===null?'Missing':n(x.balance),x.missing.join(', ')]),note:'Section mapping only; explicit zero rows are needed for zero costs. Nonzero balance check means reconcile, not an audited statement. Balance-sheet snapshots do not create a cash-flow statement without transaction or prior-period data.'}});
  return {reports,errors};
}
export function reportCSV(report:Pick<WorkbookResult,'columns'|'rows'>){return toCSV([report.columns,...report.rows]);}
