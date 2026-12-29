'use client';

import { useState } from 'react';
import Link from 'next/link';
import ExportButton from '@/components/business-solutions/ExportButton';
import { AlertTriangle, ArrowDownToLine, CheckCircle2, FileSpreadsheet, LockKeyhole, TrendingUp, Wallet, UploadCloud, ArrowRight } from 'lucide-react';
import { analyzeCash, analyzeEcommerce, readInvoices, readExpenses, readForecast, money, toCSV, MAX_FILE_BYTES, INVOICE_HEADERS, EXPENSE_HEADERS, FORECAST_HEADERS, ECOM_HEADERS, DEMO_INVOICES, DEMO_EXPENSES, DEMO_FORECAST, DEMO_ECOM, type CashReport, type EcomReport } from '@/lib/business-intelligence';

type Mode = 'cash' | 'ecommerce';
type FileState = {name:string; text:string};
const today = () => new Date().toISOString().slice(0,10);
const dateMonth = (date:string) => date.slice(0,7)+'-01';
const card='rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm';
const input='w-full rounded-xl border border-border-subtle bg-surface px-3 py-2.5 text-content-primary text-sm focus:outline-none focus:ring-2 focus:ring-teal-500';
const action='inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 font-semibold text-white hover:bg-teal-800 focus-visible:ring-2 focus-visible:ring-teal-500 disabled:cursor-not-allowed disabled:opacity-50';
const secondary='inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-sm font-semibold text-content-primary hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-teal-500';
const demoDate='2026-12-29';
const demoStart='2026-12-01';
const INR = (n:number) => n/100;

function download(name:string,text:string,type='text/csv;charset=utf-8') {
  const url=URL.createObjectURL(new Blob([text],{type}));
  const link=document.createElement('a');
  link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function readFile(file:File|undefined):Promise<FileState|null> {
  if(!file) return null;
  if(!file.name.toLowerCase().endsWith('.csv')) throw new Error('Save the Excel sheet as CSV (UTF-8) before uploading.');
  if(file.size>MAX_FILE_BYTES) throw new Error('The file exceeds 2 MB. Export a smaller period.');
  return {name:file.name,text:await file.text()};
}
function FileField({id,title,note,headers,file,onChange,onError}:{id:string;title:string;note:string;headers:readonly string[];file:FileState|null;onChange:(v:FileState|null)=>void;onError:(v:string)=>void}) {
  return <div className={card+' flex min-w-0 flex-col gap-3'}>
    <div className="flex items-start gap-3"><span className="rounded-xl bg-brand-muted p-2 text-brand"><FileSpreadsheet size={20}/></span><div className="min-w-0"><label htmlFor={id} className="font-bold text-content-primary">{title}</label><p className="mt-1 text-sm text-content-muted">{note}</p></div></div>
    <input id={id} type="file" accept=".csv,text/csv" className={input+' file:mr-3 file:rounded-lg file:border-0 file:bg-brand-muted file:px-3 file:py-2 file:font-semibold file:text-brand'} onChange={async e=>{onChange(null);try{const result=await readFile(e.target.files?.[0]);onChange(result);}catch(err){onError(err instanceof Error?err.message:'Could not read CSV.');}}}/>
    {file&&<p className="break-all text-xs text-success"><CheckCircle2 size={14} className="inline mr-1"/>{file.name}</p>}
    <button type="button" className={secondary+' self-start'} onClick={()=>download(id+'-template.csv',headers.join(',')+'\r\n')}><ArrowDownToLine size={15}/> CSV template</button>
    <p className="break-words text-xs leading-relaxed text-content-muted">Required columns: {headers.join(', ')}</p>
  </div>;
}
function KPI({label,value,note,tone='normal'}:{label:string;value:string;note:string;tone?:'normal'|'warn'|'good'}) {
  return <div className={card}><p className="text-xs font-semibold uppercase tracking-wider text-content-muted">{label}</p><p className={('mt-2 text-xl font-bold tabular-nums sm:text-2xl break-words '+(tone==='warn'?'text-red-600 dark:text-red-400':tone==='good'?'text-teal-700 dark:text-teal-300':'text-content-primary'))}>{value}</p><p className="mt-2 text-xs text-content-muted">{note}</p></div>;
}
const tableClass='w-full min-w-[580px] text-sm';
const th='p-3 bg-surface-muted text-left text-xs uppercase tracking-wide text-content-muted';
const td='p-3 border-t border-border-subtle text-content-primary';
function CashResults({report:r}:{report:CashReport}) {
  const max=Math.max(1,...Object.values(r.aging));
  return <>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <KPI label="Invoice revenue" value={money(r.revenue)} note="Issued in selected period"/>
      <KPI label="Operating contribution" value={money(r.operatingResult)} note="Revenue − supplied direct costs − expenses" tone={r.operatingResult<0?'warn':'good'}/>
      <KPI label="Total receivables" value={money(r.outstanding)} note="All open invoices at snapshot"/>
      <KPI label="Overdue receivables" value={money(r.overdue)} note="Past due as of report date" tone={r.overdue?'warn':'normal'}/>
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={card}><h3 className="font-bold text-content-primary">Receivables aging</h3><p className="mt-1 text-xs text-content-muted">Days past due; days 0 and future dues are not overdue.</p>
        <div className="mt-5 space-y-4">{Object.entries(r.aging).map(([label,value])=><div key={label}><div className="flex justify-between gap-2 text-sm"><span>{label}</span><strong>{money(value)}</strong></div><div className="mt-1 h-3 overflow-hidden rounded-full bg-surface-muted"><div className={label==='Not due'?'h-full rounded-full bg-teal-500':'h-full rounded-full bg-amber-500'} style={{width:(value/max*100)+'%'}}/></div></div>)}</div>
      </section>
      <section className={card}><h3 className="font-bold text-content-primary">Operating result bridge</h3><p className="mt-1 text-xs text-content-muted">Not a full audited P&L; tax, accruals and unprovided costs are excluded.</p><dl className="mt-4 divide-y divide-border-subtle">{[['Invoice revenue',r.revenue],['Less direct costs',-r.directCost],['Gross contribution',r.contribution],['Less supplied operating expenses',-r.overhead],['Operating contribution',r.operatingResult]].map(([label,val])=><div key={String(label)} className="flex justify-between gap-3 py-3 text-sm"><dt>{label}</dt><dd className="font-semibold tabular-nums">{money(Number(val))}</dd></div>)}</dl>
      </section>
    </div>
    <section className={card}><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold text-content-primary">Collections priority</h3><p className="text-xs text-content-muted">Oldest open invoices first. Verify the balance before contacting customers.</p></div><ExportButton className={secondary} onExport={()=>download('receivable-exceptions.csv',toCSV([['invoice_id','customer','project','due_date','open_INR','days_overdue','aging_bucket'],...r.receivables.map(x=>[x.id,x.customer,x.project,x.due,INR(x.open),x.overdueDays,x.bucket])]))}><ArrowDownToLine size={16}/> Export receivables</ExportButton></div>
      {r.receivables.length===0?<p className="text-sm text-content-muted">No outstanding invoices in the provided snapshot.</p>:<div className="overflow-x-auto"><table className={tableClass}><caption className="sr-only">Prioritized open receivables</caption><thead><tr>{['Invoice','Customer','Due','Balance','Overdue'].map(x=><th key={x} className={th} scope="col">{x}</th>)}</tr></thead><tbody>{r.receivables.slice(0,25).map(x=><tr key={x.id}><td className={td}>{x.id}</td><td className={td}>{x.customer}</td><td className={td}>{x.due}</td><td className={td}>{money(x.open)}</td><td className={td}>{x.overdueDays?x.overdueDays+' days':'Not due'}</td></tr>)}</tbody></table></div>}
      {r.receivables.length>25&&<p className="mt-2 text-xs text-content-muted">Showing first 25; export contains all {r.receivables.length} invoices.</p>}
    </section>
    <section className={card}><div className="mb-3 flex flex-wrap justify-between gap-3"><div><h3 className="font-bold text-content-primary">Customer contribution</h3><p className="text-xs text-content-muted">Before overhead; open amounts include historical invoices.</p></div><ExportButton className={secondary} onExport={()=>download('customer-contribution.csv',toCSV([['customer','revenue_INR','direct_cost_INR','contribution_INR','outstanding_INR'],...r.customers.map(x=>[x.customer,INR(x.revenue),INR(x.cost),INR(x.profit),INR(x.outstanding)])]))}><ArrowDownToLine size={16}/> Export customers</ExportButton></div><div className="overflow-x-auto"><table className={tableClass}><thead><tr>{['Customer','Revenue','Direct cost','Contribution','Outstanding'].map(x=><th key={x} className={th} scope="col">{x}</th>)}</tr></thead><tbody>{r.customers.slice(0,25).map(x=><tr key={x.customer}><td className={td}>{x.customer}</td><td className={td}>{money(x.revenue)}</td><td className={td}>{money(x.cost)}</td><td className={td}>{money(x.profit)}</td><td className={td}>{money(x.outstanding)}</td></tr>)}</tbody></table></div>
      {r.lossProjects.length>0&&<div className="mt-4 rounded-xl border border-amber-500/30 bg-warning-muted p-4 text-sm text-content-primary"><strong>Review {r.lossProjects.length} negative-contribution invoice(s).</strong> {r.lossProjects.slice(0,5).map(x=>x.id+' ('+money(x.profit)+')').join(', ')}. Verify supplied direct costs before acting.</div>}
    </section>
    <ExportButton className={secondary+' self-start'} onExport={()=>download('cash-profit-summary.csv',toCSV([['as_of',r.asOf],['period_start',r.start],['metric','INR'],['Invoice revenue',INR(r.revenue)],['Direct costs',INR(r.directCost)],['Gross contribution',INR(r.contribution)],['Operating expenses',INR(r.overhead)],['Operating contribution',INR(r.operatingResult)],['Open receivables',INR(r.outstanding)],['Overdue receivables',INR(r.overdue)],...Object.entries(r.aging).map(([k,v])=>[k,INR(v)])]))}><ArrowDownToLine size={16}/> Export summary</ExportButton>
  </>;
}
function EcomResults({report:r}:{report:EcomReport}) {
  const m=r.totals;
  return <>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4"><KPI label="Net sales" value={money(m.net)} note="Gross less discounts and refunds"/><KPI label="Contribution" value={money(m.profit)} note="Net sales less supplied variable costs" tone={m.profit<0?'warn':'good'}/><KPI label="Refunds" value={money(m.refund)} note="Refunds on selected order cohort"/><KPI label="Settlement difference" value={money(m.difference)} note="Expected less received; not necessarily loss" tone={m.difference!==0?'warn':'normal'}/></div>
    <section className={card}><h3 className="font-bold">Where margin goes</h3><dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[['Fees',m.fees],['Shipping',m.shipping],['Advertising allocated',m.ads],['Net cost of goods',m.cogs]].map(([label,v])=><div className="rounded-xl bg-surface-muted p-3" key={String(label)}><dt className="text-xs text-content-muted">{label}</dt><dd className="font-bold">{money(Number(v))}</dd></div>)}</dl></section>
    <section className={card}><div className="mb-3 flex flex-wrap justify-between gap-3"><div><h3 className="font-bold">SKU and channel results</h3><p className="text-xs text-content-muted">Lowest contribution first. Excludes overhead and taxes not provided.</p></div><ExportButton onExport={()=>download('sku-contribution.csv',toCSV([['channel','sku','orders','net_sales_INR','contribution_INR','refunds_INR','settlement_difference_INR'],...r.groups.map(x=>[x.channel,x.sku,x.orders,INR(x.net),INR(x.profit),INR(x.refund),INR(x.difference)])]))} className={secondary}><ArrowDownToLine size={16}/> Export SKUs</ExportButton></div><div className="overflow-x-auto"><table className={tableClass}><thead><tr>{['Channel','SKU','Orders','Net sales','Contribution','Difference'].map(x=><th key={x} className={th} scope="col">{x}</th>)}</tr></thead><tbody>{r.groups.slice(0,25).map(x=><tr key={JSON.stringify([x.channel,x.sku])}><td className={td}>{x.channel}</td><td className={td}>{x.sku}</td><td className={td}>{x.orders}</td><td className={td}>{money(x.net)}</td><td className={td}>{money(x.profit)}</td><td className={td}>{money(x.difference)}</td></tr>)}</tbody></table></div></section>
    <section className={card}><div className="mb-3 flex flex-wrap justify-between gap-3"><div><h3 className="font-bold">Orders to review ({r.exceptions.length})</h3><p className="text-xs text-content-muted">Review negative contribution or nonzero settlement differences; normal payout timing may explain differences.</p></div><ExportButton className={secondary} onExport={()=>download('order-exceptions.csv',toCSV([['channel','order_id','sku','contribution_INR','expected_INR','received_INR','difference_INR'],...r.exceptions.map(x=>[x.channel,x.id,x.sku,INR(x.profit),INR(x.expected),INR(x.received),INR(x.difference)])]))}><ArrowDownToLine size={16}/> Export exceptions</ExportButton></div><div className="overflow-x-auto"><table className={tableClass}><thead><tr>{['Channel','Order','SKU','Contribution','Expected','Received','Difference'].map(x=><th key={x} className={th} scope="col">{x}</th>)}</tr></thead><tbody>{r.exceptions.slice(0,25).map(x=><tr key={JSON.stringify([x.channel,x.id])}><td className={td}>{x.channel}</td><td className={td}>{x.id}</td><td className={td}>{x.sku}</td><td className={td}>{money(x.profit)}</td><td className={td}>{money(x.expected)}</td><td className={td}>{money(x.received)}</td><td className={td}>{money(x.difference)}</td></tr>)}</tbody></table></div>{r.exceptions.length===0&&<p className="mt-3 text-sm text-content-muted">No exceptions against the supplied fields.</p>}</section>
  </>;
}
export default function BusinessIntelligence({initialMode='cash'}:{initialMode?:Mode}) {
  const [mode,setMode]=useState<Mode>(initialMode);
  const [demo,setDemo]=useState(true);
  const [start,setStart]=useState(demoStart),[asOf,setAsOf]=useState(demoDate);
  const [invoices,setInvoices]=useState<FileState|null>(null),[expenses,setExpenses]=useState<FileState|null>(null),[orders,setOrders]=useState<FileState|null>(null),[forecast,setForecast]=useState<FileState|null>(null);
  const [opening,setOpening]=useState('50000');
  const [cash,setCash]=useState<CashReport|null>(()=>initialMode==='cash'?analyzeCash(readInvoices(DEMO_INVOICES),readExpenses(DEMO_EXPENSES),demoStart,demoDate):null);
  const [ecom,setEcom]=useState<EcomReport|null>(()=>initialMode==='ecommerce'?analyzeEcommerce(DEMO_ECOM,demoStart,demoDate):null);
  const [future,setFuture]=useState<ReturnType<typeof readForecast>|null>(null);
  const [error,setError]=useState('');
  const [reportDemo,setReportDemo]=useState(true);
  const clearReport=()=>{setCash(null);setEcom(null);setFuture(null);setError('');};
  function chooseMode(m:Mode) {
    setMode(m);clearReport();
    if(demo){setStart(demoStart);setAsOf(demoDate);setOpening('50000');if(m==='cash')setCash(analyzeCash(readInvoices(DEMO_INVOICES),readExpenses(DEMO_EXPENSES),demoStart,demoDate));else setEcom(analyzeEcommerce(DEMO_ECOM,demoStart,demoDate));setReportDemo(true);}
  }
  function changeSource(d:boolean) {
    setDemo(d);clearReport();setInvoices(null);setExpenses(null);setOrders(null);setForecast(null);setOpening(d?'50000':'');const now=today();setStart(d?demoStart:dateMonth(now));setAsOf(d?demoDate:now);
    if(d){if(mode==='cash')setCash(analyzeCash(readInvoices(DEMO_INVOICES),readExpenses(DEMO_EXPENSES),demoStart,demoDate));else setEcom(analyzeEcommerce(DEMO_ECOM,demoStart,demoDate));setReportDemo(true);}
  }
  function run() {
    clearReport();
    try {
      if(mode==='cash'){
        if(!demo&&(!invoices||!expenses))throw new Error('Upload both invoice and operating-expense CSV files. Use a header-only expense file if there were none.');
        const result=analyzeCash(readInvoices(demo?DEMO_INVOICES:invoices!.text),readExpenses(demo?DEMO_EXPENSES:expenses!.text),start,asOf);
        if(demo)setFuture(readForecast(DEMO_FORECAST,opening));
        else if(forecast)setFuture(readForecast(forecast.text,opening));
        setCash(result);
      } else {
        if(!demo&&!orders)throw new Error('Upload your order-level CSV first.');
        setEcom(analyzeEcommerce(demo?DEMO_ECOM:orders!.text,start,asOf));
      }
      setReportDemo(demo);
    }catch(e){setError(e instanceof Error?e.message:'Unable to calculate report.');}
  }
  const selectFile=(setter:(v:FileState|null)=>void)=>(v:FileState|null)=>{setter(v);clearReport();};
  return <div className="space-y-5">
    <section className={card+' space-y-4'} aria-label="Report setup">
      <div className="flex flex-wrap items-center gap-2"><button type="button" aria-pressed={mode==='cash'} onClick={()=>chooseMode('cash')} className={mode==='cash'?action:secondary}><Wallet size={18}/> Cash &amp; Profit</button><button type="button" aria-pressed={mode==='ecommerce'} onClick={()=>chooseMode('ecommerce')} className={mode==='ecommerce'?action:secondary}><TrendingUp size={18}/> E-commerce Profit</button></div>
      <div className="flex flex-wrap gap-2"><button aria-pressed={demo} className={demo?secondary+' border-teal-500 text-brand':secondary} onClick={()=>changeSource(true)}>Explore sample data</button><button aria-pressed={!demo} className={!demo?secondary+' border-teal-500 text-brand':secondary} onClick={()=>changeSource(false)}><UploadCloud size={16}/> Use my CSV exports</button></div>
      <div className="rounded-xl bg-brand-muted p-3 text-sm text-content-primary"><LockKeyhole size={16} className="inline mr-2"/>Files are processed in this browser. No file upload to our servers, no account needed, no AI transmission, and no automatic storage by this tool. Use anonymized IDs in place of personal names.</div>
      <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Period start<input type="date" className={input+' mt-1'} value={start} onChange={e=>{setStart(e.target.value);clearReport();}}/></label><label className="text-sm font-semibold">Snapshot as of<input type="date" className={input+' mt-1'} value={asOf} onChange={e=>{setAsOf(e.target.value);clearReport();}}/></label></div>
      <p className="text-xs text-content-muted">All amounts in INR, excluding GST. Supply accurate period exports and paid-to-date values as of the snapshot; do not include future transactions. CSV UTF-8, max 2 MB / 5,000 rows each.</p>
      {!demo&&(mode==='cash'?<div className="grid gap-3 md:grid-cols-2"><FileField id="invoices" title="Invoices & collections snapshot" note="Include all open invoices, even those before the period." headers={INVOICE_HEADERS} file={invoices} onChange={selectFile(setInvoices)} onError={setError}/><FileField id="expenses" title="Operating expenses" note="Exclude direct invoice costs to avoid double counting." headers={EXPENSE_HEADERS} file={expenses} onChange={selectFile(setExpenses)} onError={setError}/></div>:<FileField id="orders" title="Multi-channel order economics" note="One row per channel/order. Use consolidated order-level amounts, not per-item duplicates." headers={ECOM_HEADERS} file={orders} onChange={selectFile(setOrders)} onError={setError}/>)}
      {mode==='cash'&&<details className="rounded-xl border border-border-subtle p-4"><summary className="cursor-pointer font-semibold">Optional 13-week cash scenario</summary><p className="mt-2 text-xs text-content-muted">Enter current cash and explicit weekly receipts/payments. This is a scenario, not a predicted collection date; no assumption invoices will be paid on time.</p><label className="mt-3 block text-sm font-medium">Opening cash (INR)<input value={opening} inputMode="decimal" onChange={e=>{setOpening(e.target.value);clearReport();}} className={input+' mt-1'}/></label>{!demo&&<div className="mt-3"><FileField id="forecast" title="Weekly forecast assumptions" note="Exactly weeks 1–13, with expected receipts and expected payments." headers={FORECAST_HEADERS} file={forecast} onChange={selectFile(setForecast)} onError={setError}/></div>}{demo&&<button type="button" className={secondary+' mt-3'} onClick={()=>download('forecast-example.csv',DEMO_FORECAST)}>Download fictional assumptions</button>}</details>}
      {error&&<div role="alert" className="rounded-xl border border-red-500/40 bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-200"><AlertTriangle className="inline mr-2" size={18}/>{error}</div>}
      <button type="button" onClick={run} className={action}>Calculate report <ArrowRight size={17}/></button>
    </section>
    {(cash||ecom)&&<section className="space-y-4" aria-live="polite" aria-label="Calculated business report"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-2xl font-bold text-content-primary">Your business report</h2><span className="rounded-full bg-brand-muted px-3 py-1 text-xs font-semibold text-brand">{reportDemo?'Fictional sample data':'Calculated from your local CSV'}</span></div><p className="text-sm text-content-muted">{cash?.start??ecom?.start} to {cash?.asOf??ecom?.asOf}</p>
      {cash&&<CashResults report={cash}/>}
      {ecom&&<EcomResults report={ecom}/>}
      {future&&<section className={card}><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">13-week cash scenario</h3><ExportButton className={secondary} onExport={()=>download('cash-scenario.csv',toCSV([['week','opening_INR','expected_receipts_INR','expected_payments_INR','closing_INR'],...future.map(x=>[x.week,INR(x.open),INR(x.receipts),INR(x.payments),INR(x.close)])]))}><ArrowDownToLine size={16}/> Export forecast</ExportButton></div><p className="mt-1 text-xs text-content-muted">Assumptions provided by you or illustrative sample. Negative balances highlight estimated shortfall, not guaranteed outcomes.</p><div className="mt-4 overflow-x-auto"><table className={tableClass}><thead><tr>{['Week','Opening','Receipts','Payments','Closing'].map(x=><th scope="col" className={th} key={x}>{x}</th>)}</tr></thead><tbody>{future.map(x=><tr key={x.week}><td className={td}>{x.week}</td><td className={td}>{money(x.open)}</td><td className={td}>{money(x.receipts)}</td><td className={td}>{money(x.payments)}</td><td className={td+(x.close<0?' font-bold text-red-500':'')}>{money(x.close)}</td></tr>)}</tbody></table></div></section>}
      <div className="rounded-2xl border border-brand/30 bg-brand-muted p-5"><h3 className="font-bold text-content-primary">Need a reviewed, tailored business report?</h3><p className="mt-2 text-sm text-content-muted">Request a fixed-scope engagement with source mapping, exception review and management-ready output. No payment or delivery commitment until scope and fees are agreed. The local report is informational, not accounting certification or investment advice.</p><Link className={action+' mt-4'} href={'/contact?service='+encodeURIComponent(mode==='cash'?'Cash & Profit Intelligence':'E-commerce Profit Intelligence')}>Request paid report <ArrowRight size={16}/></Link></div>
    </section>}
  </div>;
}
