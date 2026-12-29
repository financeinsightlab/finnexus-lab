import { parseCSV, parseMoney, InputError } from './business-intelligence';

export const BUDGET_COLUMNS = ['month','department','category','kind','budget','actual'] as const;
export const PAYABLE_COLUMNS = ['bill_id','vendor','due_date','amount','paid_to_date'] as const;
export const INVENTORY_COLUMNS = ['sku','channel','stock_units','unit_cost','units_sold','period_days','lead_days','safety_stock'] as const;
export const CUSTOMER_COLUMNS = ['order_id','customer_id','date','net_sales','contribution','acquisition_cost'] as const;
export const DEMO_BUDGET = [BUDGET_COLUMNS.join(','),'2026-10,Core,Sales,revenue,150000,145000','2026-10,Core,Delivery,expense,60000,64000','2026-10,Admin,Overhead,expense,30000,28000','2026-11,Core,Sales,revenue,180000,195000','2026-11,Core,Delivery,expense,72000,78000','2026-11,Admin,Overhead,expense,33000,35000','2026-12,Core,Sales,revenue,210000,220000','2026-12,Core,Delivery,expense,84000,90000','2026-12,Admin,Overhead,expense,35000,39000'].join('\n');
export const DEMO_PAYABLES = [PAYABLE_COLUMNS.join(','),'B01,Vendor A,2026-12-01,26000,10000','B02,Vendor B,2026-12-28,18000,0','B03,Vendor C,2027-01-05,35000,5000','B04,Vendor A,2027-01-12,42000,0'].join('\n');
export const DEMO_INVENTORY = [INVENTORY_COLUMNS.join(','),'SKU-A,Market A,40,250,160,30,10,15','SKU-B,Market A,100,450,20,30,7,10','SKU-C,Own store,0,900,40,30,14,5','SKU-D,Own store,50,100,0,30,5,10'].join('\n');
export const DEMO_CUSTOMERS = [CUSTOMER_COLUMNS.join(','),'C01,P01,2026-10-01,2400,800,500','C02,P02,2026-10-03,3600,1200,700','C03,P01,2026-11-03,1800,600,0','C04,P03,2026-11-04,4000,1200,800','C05,P02,2026-12-06,3500,1000,0','C06,P04,2026-12-10,5000,1300,900'].join('\n');

function table(source: string, fields: readonly string[], label: string) {
  const [header,...rows] = parseCSV(source);
  const names=header.map(x=>x.toLowerCase());
  if(new Set(names).size!==names.length) throw new InputError(label+': duplicate column names.');
  const missing=fields.filter(k=>!names.includes(k));
  if(missing.length) throw new InputError(label+': missing columns '+missing.join(', '));
  if(!rows.length) throw new InputError(label+': provide at least one row.');
  return rows.map((r,i)=>{
    if(r.length!==header.length) throw new InputError(label+' row '+(i+2)+': wrong column count.');
    return Object.fromEntries(fields.map(k=>[k,r[names.indexOf(k)]]));
  });
}
function need(x:string,label:string){if(!x||x.length>160)throw new InputError(label+': required (max 160 characters).');return x;}
function date(x:string,label:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(x)||!Number.isFinite(Date.parse(x))||new Date(x).toISOString().slice(0,10)!==x)throw new InputError(label+': invalid YYYY-MM-DD date.');return x;}
function month(x:string){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(x))throw new InputError('Month must be YYYY-MM.');return x;}
function integer(x:string,label:string,max=10_000_000){if(!/^\d{1,8}$/.test(x)||Number(x)>max)throw new InputError(label+': enter nonnegative whole number ≤ '+max+'.');return Number(x);}
function duplicate(seen:Set<string>,key:string){if(seen.has(key.toLowerCase()))throw new InputError('Duplicate key '+key+'.');seen.add(key.toLowerCase());}
export function budgetReport(source:string,department='All departments'){
  const seen=new Set<string>();
  const rows=table(source,BUDGET_COLUMNS,'Budget').map((r,i)=>{
    const m=month(r.month), dep=need(r.department,'Department'), cat=need(r.category,'Category'), kind=r.kind.toLowerCase();
    if(kind!=='revenue'&&kind!=='expense')throw new InputError('Row '+(i+2)+': kind must be revenue or expense.');
    duplicate(seen,JSON.stringify([m,dep,cat,kind]));
    const budget=parseMoney(r.budget,'Budget'), actual=parseMoney(r.actual,'Actual');
    return {month:m,department:dep,category:cat,kind,budget,actual,favorable:kind==='revenue'?actual-budget:budget-actual};
  });
  const filtered=rows.filter(r=>department==='All departments'||r.department===department);
  const groups=new Map<string,{month:string;budgetRevenue:number;actualRevenue:number;budgetCost:number;actualCost:number}>();
  for(const r of filtered){const g=groups.get(r.month)??{month:r.month,budgetRevenue:0,actualRevenue:0,budgetCost:0,actualCost:0};if(r.kind==='revenue'){g.budgetRevenue+=r.budget;g.actualRevenue+=r.actual}else{g.budgetCost+=r.budget;g.actualCost+=r.actual}groups.set(r.month,g);}
  const monthly=[...groups.values()].sort((a,b)=>a.month.localeCompare(b.month)).map(g=>({...g,budgetProfit:g.budgetRevenue-g.budgetCost,actualProfit:g.actualRevenue-g.actualCost,variance:(g.actualRevenue-g.actualCost)-(g.budgetRevenue-g.budgetCost)}));
  const totals=monthly.reduce((a,r)=>({budgetRevenue:a.budgetRevenue+r.budgetRevenue,actualRevenue:a.actualRevenue+r.actualRevenue,budgetProfit:a.budgetProfit+r.budgetProfit,actualProfit:a.actualProfit+r.actualProfit,variance:a.variance+r.variance}),{budgetRevenue:0,actualRevenue:0,budgetProfit:0,actualProfit:0,variance:0});
  return {departments:[...new Set(rows.map(r=>r.department))].sort(),monthly,rows:filtered.sort((a,b)=>a.favorable-b.favorable),totals};
}
export function payableReport(source:string,asOf:string){
  date(asOf,'Snapshot date');const seen=new Set<string>();
  const rows=table(source,PAYABLE_COLUMNS,'Payables').map(r=>{const id=need(r.bill_id,'Bill ID');duplicate(seen,id);const due=date(r.due_date,'Due date'),amount=parseMoney(r.amount,'Bill amount'),paid=parseMoney(r.paid_to_date,'Paid amount');if(paid>amount)throw new InputError(id+': paid exceeds amount.');
    const balance=amount-paid,overdueDays=Math.max(0,Math.round((Date.parse(asOf)-Date.parse(due))/86400000));
    return {id,vendor:need(r.vendor,'Vendor'),due,amount,paid,balance,overdueDays};
  }).filter(r=>r.balance>0).sort((a,b)=>a.due.localeCompare(b.due));
  const total=rows.reduce((s,r)=>s+r.balance,0),overdue=rows.filter(r=>r.overdueDays>0).reduce((s,r)=>s+r.balance,0),next30=rows.filter(r=>r.due>=asOf&&Date.parse(r.due)-Date.parse(asOf)<=30*86400000).reduce((s,r)=>s+r.balance,0);
  return {rows,total,overdue,next30};
}
export function inventoryReport(source:string){
  const seen=new Set<string>();
  const rows=table(source,INVENTORY_COLUMNS,'Inventory').map(r=>{
    const sku=need(r.sku,'SKU'),channel=need(r.channel,'Channel');duplicate(seen,JSON.stringify([sku,channel]));
    const stock=integer(r.stock_units,'Stock'),cost=parseMoney(r.unit_cost,'Unit cost'),sold=integer(r.units_sold,'Sold units'),period=integer(r.period_days,'Period days',366),lead=integer(r.lead_days,'Lead time',365),safety=integer(r.safety_stock,'Safety stock');
    if(!period)throw new InputError('Period days must be positive.');
    const daily=sold/period,reorder=Math.ceil(daily*lead+safety),daysStock=daily>0?stock/daily:null;
    if(stock*cost>Number.MAX_SAFE_INTEGER/5000)throw new InputError('Inventory value exceeds report precision limit.');
    return {sku,channel,stock,sold,cost,period,lead,safety,stockValue:stock*cost,daysStock,reorder,shortfall:Math.max(0,reorder-stock),status:stock===0?'Out of stock':stock<reorder?'Below reorder point':sold===0?'No period sales':'Above reorder point'};
  }).sort((a,b)=>b.shortfall-a.shortfall);
  return {rows,totalValue:rows.reduce((s,r)=>s+r.stockValue,0),shortages:rows.filter(r=>r.shortfall>0).length,noSales:rows.filter(r=>r.sold===0).length};
}
function validatedCustomerOrders(source:string){
  const seen=new Set<string>();return table(source,CUSTOMER_COLUMNS,'Customers').map(r=>{
    const id=need(r.order_id,'Order ID');duplicate(seen,id);
    const net=parseMoney(r.net_sales,'Net sales'),contribution=parseMoney(r.contribution,'Contribution',true);
    if(contribution>net)throw new InputError(id+': contribution exceeds supplied net sales.');
    return {id,customer:need(r.customer_id,'Customer ID'),date:date(r.date,'Order date'),net,contribution,acquisition:parseMoney(r.acquisition_cost,'Acquisition cost')};
  }).sort((a,b)=>a.date.localeCompare(b.date));
}
export function customerReport(source:string){
  const rows=validatedCustomerOrders(source);
  const groups=new Map<string,{customer:string;first:string;last:string;orders:number;net:number;contribution:number;acquisition:number}>();
  for(const r of rows){const g=groups.get(r.customer)??{customer:r.customer,first:r.date,last:r.date,orders:0,net:0,contribution:0,acquisition:0};g.last=r.date;g.orders++;g.net+=r.net;g.contribution+=r.contribution;g.acquisition+=r.acquisition;groups.set(r.customer,g);}
  const customers=[...groups.values()].sort((a,b)=>b.contribution-a.contribution);
  const cohorts=new Map<string,{month:string;customers:number;repeat:number;net:number;contribution:number;acquisition:number}>();
  for(const g of customers){const m=g.first.slice(0,7),c=cohorts.get(m)??{month:m,customers:0,repeat:0,net:0,contribution:0,acquisition:0};c.customers++;if(g.orders>1)c.repeat++;c.net+=g.net;c.contribution+=g.contribution;c.acquisition+=g.acquisition;cohorts.set(m,c);}
  const totalNet=customers.reduce((s,r)=>s+r.net,0),totalContribution=customers.reduce((s,r)=>s+r.contribution,0),repeat=customers.filter(r=>r.orders>1).length;
  return {customers,cohorts:[...cohorts.values()].sort((a,b)=>a.month.localeCompare(b.month)),totalNet,totalContribution,repeat};
}

// Observed acquisition cohorts, retention and payback. The supplied dataset may
// not contain first-ever customer orders; this never extrapolates lifetime value.
export function customerRetentionReport(source:string,asOf:string){
  date(asOf,'As-of date');
  const rows=validatedCustomerOrders(source).filter(r=>r.date<=asOf);
  const monthNumber=(s:string)=>Number(s.slice(0,4))*12+Number(s.slice(5,7))-1;
  const endMonth=monthNumber(asOf);
  const groups=new Map<string,typeof rows>();
  for(const row of rows){const list=groups.get(row.customer)??[];list.push(row);groups.set(row.customer,list);}
  const customers=[...groups].map(([id,list])=>{
    const first=list[0].date,last=list.at(-1)!.date;
    const net=list.reduce((a,r)=>a+r.net,0),contribution=list.reduce((a,r)=>a+r.contribution,0),acquisition=list.reduce((a,r)=>a+r.acquisition,0);
    const recencyDays=Math.round((Date.parse(asOf)-Date.parse(last))/86400000);
    const segment=recencyDays<=30?(list.length>1?'Active repeat':'Recent first-time'):recencyDays<=90?'Needs re-engagement':'Dormant';
    const monthly=new Map<number,number>();
    for(const row of list){const m=monthNumber(row.date);monthly.set(m,(monthly.get(m)??0)+row.contribution);}
    // Use cumulative contribution less the actual reported acquisition cost.
    // "Payback" means nonnegative accumulated amount after all reported acquisition costs to date, not guaranteed future recovery.
    let cumulative=-acquisition,paybackMonths:number|null=null;
    if(acquisition>0){for(const [m,value] of monthly){cumulative+=value;if(paybackMonths===null&&cumulative>=0)paybackMonths=m-monthNumber(first);}}
    return {id,first,last,recencyDays,orders:list.length,net,contribution,acquisition,segment,paybackMonths,activeMonths:new Set(list.map(r=>monthNumber(r.date)))};
  });
  const cohorts=new Map<string,typeof customers>();
  for(const c of customers){const key=c.first.slice(0,7);const list=cohorts.get(key)??[];list.push(c);cohorts.set(key,list);}
  const retention=[...cohorts].sort(([a],[b])=>a.localeCompare(b)).flatMap(([key,list])=>{
    const firstMonth=monthNumber(key),maxAge=Math.min(23,endMonth-firstMonth);
    return Array.from({length:maxAge+1},(_,age)=>{
      const active=list.filter(c=>c.activeMonths.has(firstMonth+age)).length;
      return {cohort:key,monthAge:age,customers:list.length,active,percent:100*active/list.length,partial:firstMonth+age===endMonth&&new Date(Date.parse(asOf)+86400000).toISOString().slice(0,7)===asOf.slice(0,7)};
    });
  });
  const purchased=customers.filter(c=>c.acquisition>0);
  return {customers:customers.map(c=>({id:c.id,first:c.first,last:c.last,recencyDays:c.recencyDays,orders:c.orders,net:c.net,contribution:c.contribution,acquisition:c.acquisition,segment:c.segment,paybackMonths:c.paybackMonths})),retention,observedNet:customers.reduce((a,c)=>a+c.net,0),observedContribution:customers.reduce((a,c)=>a+c.contribution,0),acquiredWithCost:purchased.length,averageReportedCAC:purchased.length?purchased.reduce((a,c)=>a+c.acquisition,0)/purchased.length:null,paybackObserved:purchased.filter(c=>c.paybackMonths!==null).length};
}
export type PricingInputs={price:string;unitCost:string;shipping:string;adCost:string;other:string;feePct:string;targetPct:string};
export function priceScenario(inputs:PricingInputs){
  const p=parseMoney(inputs.price,'Price'),fixed=parseMoney(inputs.unitCost,'Unit COGS')+parseMoney(inputs.shipping,'Shipping')+parseMoney(inputs.adCost,'Advertising')+parseMoney(inputs.other,'Other variable costs');
  const pct=(s:string,label:string)=>{if(!/^\d{1,3}(?:\.\d{1,2})?$/.test(s)||Number(s)<0||Number(s)>=100)throw new InputError(label+': provide 0 to <100 percent.');return Number(s)/100;};
  const fee=pct(inputs.feePct,'Fee'),target=pct(inputs.targetPct,'Target margin');
  if(fee+target>=1)throw new InputError('Fee and target margin together must be below 100%.');
  const fees=Math.round(p*fee),profit=p-fixed-fees;
  return {price:p,fixed,fees,profit,margin:p?profit/p:null,breakEven:Math.ceil(fixed/(1-fee)),targetPrice:Math.ceil(fixed/(1-fee-target))};
}
