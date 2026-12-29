import Link from 'next/link';
import { ArrowRight, Wallet, ShoppingCart, BarChart3, FileSpreadsheet, ShieldCheck, ChartNoAxesCombined, ClipboardCheck, Calculator } from 'lucide-react';
import { analyzeCash, readInvoices, readExpenses, money, DEMO_INVOICES, DEMO_EXPENSES } from '@/lib/business-intelligence';

export const WORKBENCH='/business-solutions/data-workbench';
export const DEMO=WORKBENCH+'?demo=1#report-results';
const primary='inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white hover:bg-teal-800 focus-visible:ring-2 focus-visible:ring-teal-500';
const secondary='inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-3 text-sm font-semibold text-content-primary hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-teal-500';
const products=[
 {name:'Cash & collections',question:'Who owes me money?',icon:Wallet,href:'/business-solutions/cash-profit',description:'See overdue invoices, customer contribution and projected cash under your own assumptions.',features:['Invoice aging and collection priorities','Revenue, costs and operating contribution','13-week cash scenarios'],action:'Open cash & profit tool'},
 {name:'E-commerce profitability',question:'Which orders actually make money?',icon:ShoppingCart,href:'/business-solutions/ecommerce-profit',description:'Measure order and SKU contribution after supplied fees, returns, costs and ads.',features:['SKU and channel profitability','Marketplace settlement exceptions','Returns, fees and contribution'],action:'Open e-commerce tool'},
 {name:'Budget & performance planning',question:'Am I on plan?',icon:BarChart3,href:'/business-solutions/planning',description:'Compare actuals with budget, supplier obligations, stock cover and pricing decisions.',features:['Budget vs actual and payables','Inventory and customer analysis','LTV, contribution and break-even scenarios'],action:'Open planning tools'},
 {name:'Connected data & reporting',question:'Can I reuse my spreadsheets?',icon:FileSpreadsheet,href:WORKBENCH,description:'Import Excel and CSV, map fields, calculate compatible reports and opt in to save private versions.',features:['Source validation and field mapping','Reconciliation, statements and forecasts','Saved history, PDF and XLSX exports*'],action:'Open data workbench'},
 {name:'Financial modelling',question:'What if assumptions change?',icon:Calculator,href:'/tools/financial-modelling',description:'Explore project economics, valuation, cost of capital and financial scenarios with explicit inputs.',features:['NPV, IRR and project scenarios','DCF valuation and cost of capital','Three-statement and startup models*'],action:'Explore finance models'},
 {name:'Private review & reporting',question:'Can I compare periods later?',icon:ClipboardCheck,href:WORKBENCH+'#private-dataset-library',description:'Keep approved company files and versions, reopen them across signed-in devices and review reports.',features:['Private company dataset library','Period comparison and report history','Archive, deletion and access controls'],action:'Open private workspace'},
] as const;

export function BusinessProductCards({title='Choose your business problem',compact=false}:{title?:string;compact?:boolean}){
 return <section id="business-products" className="scroll-mt-24" aria-labelledby="business-product-title">
  <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-brand">Business products</p><h2 id="business-product-title" className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2><p className="mt-2 max-w-2xl text-sm leading-relaxed text-content-secondary">Every card opens a working tool, not a brochure. Start with a free sample or your own supplied data.</p></div><Link prefetch={false} href={DEMO} className={secondary}>See a calculated demo <ArrowRight size={16} aria-hidden/></Link></div>
  <div className={'mt-6 grid gap-4 sm:grid-cols-2 '+(compact?'xl:grid-cols-2':'xl:grid-cols-3')}>
   {products.map((p)=><article key={p.name} className="flex min-w-0 flex-col rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm sm:p-6">
    <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-muted text-brand"><p.icon size={22} aria-hidden/></span><div><p className="text-xs font-semibold text-brand">{p.question}</p><h3 className="mt-1 text-lg font-bold tracking-tight text-content-primary">{p.name}</h3></div></div>
    <p className="mt-3 text-sm leading-relaxed text-content-secondary">{p.description}</p><ul className="mt-4 space-y-2 text-sm text-content-primary">{p.features.map(f=><li key={f} className="flex items-start gap-2"><span className="mt-1 text-brand" aria-hidden>✓</span>{f}</li>)}</ul>
    <div className="mt-auto pt-5"><Link href={p.href} prefetch={false} className={secondary+' w-full justify-between'}>{p.action}<ArrowRight size={16} className="shrink-0" aria-hidden/></Link></div>
   </article>)}
  </div><p className="mt-4 text-xs leading-relaxed text-content-muted">* Official business exports and selected financial models require eligible paid access; free analysis and sample viewing remain available.</p>
 </section>
}

export function BusinessDemoPanel(){
 const sample=analyzeCash(readInvoices(DEMO_INVOICES),readExpenses(DEMO_EXPENSES),'2026-12-01','2026-12-29');
 const values=[['Invoice revenue',sample.revenue],['Operating contribution',sample.operatingResult],['Open receivables',sample.outstanding],['Overdue receivables',sample.overdue]] as const;
 const bars=[['Not due',sample.aging['Not due']],['1–30 days',sample.aging['1–30']],['31–60 days',sample.aging['31–60']],['61–90 days',sample.aging['61–90']],['90+ days',sample.aging['90+']]] as const;
 const max=Math.max(1,...bars.map(x=>x[1]));
 return <section className="min-w-0 rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm sm:p-6" aria-label="Calculated fictional business report preview">
  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-4"><div className="flex items-center gap-2"><ChartNoAxesCombined size={20} className="text-brand" aria-hidden/><h2 className="text-lg font-bold text-content-primary">Cash & profit snapshot</h2></div><span className="rounded-md bg-brand-muted px-2.5 py-1 text-xs font-semibold text-brand">Fictional demo</span></div>
  <p className="mt-3 text-xs text-content-muted">December 2026 · as of 29 Dec · calculated with the same report engine</p>
  <dl className="mt-4 grid grid-cols-2 gap-3">{values.map(([k,v])=><div key={k} className="min-w-0 rounded-xl bg-surface-muted p-3"><dt className="text-xs font-medium leading-snug text-content-secondary">{k}</dt><dd className="mt-1 break-words text-lg font-bold tabular-nums text-content-primary sm:text-2xl">{money(v)}</dd></div>)}</dl>
  <div className="mt-5"><h3 className="text-sm font-bold text-content-primary">Receivables by due date</h3><div className="mt-3 space-y-2.5">{bars.map(([k,v])=><div key={k}><div className="flex justify-between gap-2 text-xs text-content-secondary"><span>{k}</span><span className="font-semibold tabular-nums text-content-primary">{money(v)}</span></div><div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-muted" aria-hidden><div className={'h-full rounded-full '+(k==='Not due'?'bg-teal-600':'bg-amber-600')} style={{width:(v/max*100)+'%'}}/></div></div>)}</div></div>
  <div className="mt-5 rounded-xl border border-border-subtle bg-surface-muted p-3"><p className="text-xs font-bold text-brand">What to review</p><p className="mt-1 text-sm text-content-primary">Review overdue invoices and {sample.lossProjects.length} negative-contribution {sample.lossProjects.length===1?'invoice':'invoices'} before deciding what to follow up.</p></div>
  <Link href={DEMO} prefetch={false} className={primary+' mt-4 w-full'}>Open working demo &amp; drilldowns <ArrowRight size={16} aria-hidden/></Link>
  <p className="mt-3 text-center text-xs text-content-secondary">Tried the demo? <Link prefetch={false} href="/contact?service=Pilot%20feedback" className="font-semibold text-brand underline">Share private pilot feedback</Link>.</p>
 </section>
}

export function BusinessDataAssurance(){
 return <section className="rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6" aria-labelledby="google-data-title"><div className="flex items-start gap-3"><ShieldCheck className="mt-1 shrink-0 text-brand" size={24} aria-hidden/><div><h2 id="google-data-title" className="text-lg font-bold text-content-primary">How Kunwar Analytics uses Google data</h2><p className="mt-2 text-sm leading-relaxed text-content-secondary">Kunwar Analytics helps businesses analyse revenue, expenses, cash flow, profitability and receivables. Google Sign-In is optional and uses your basic Google account identity to let you securely access your workspace.</p>
 <p className="mt-2 text-sm leading-relaxed text-content-secondary">The optional Google Sheets connector is currently limited to invited, verified pilot accounts. With your permission, it reads values from the spreadsheet and worksheet you choose to build your requested reports and comparisons. It cannot edit your sheets or continuously sync them. Imported data is not permanently stored unless you explicitly choose to save an authorised private dataset; you can disconnect the connector or delete saved versions.</p>
 <p className="mt-2 text-sm leading-relaxed text-content-secondary">Google Sheets data is used only for these requested features, not sold, used for advertising, or used to train AI models. Excel and CSV import remain available without connecting Google Sheets.</p>
 <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-brand"><Link prefetch={false} className="hover:underline" href={WORKBENCH}>Explore the Data Workbench</Link><Link prefetch={false} className="hover:underline" href="/privacy">Privacy Policy</Link><Link prefetch={false} className="hover:underline" href="/terms">Terms of Use</Link></div></div></div></section>
}

export function BusinessOfferCards(){
 return <section id="business-pricing" aria-labelledby="business-pricing-title" className="scroll-mt-24">
 <p className="text-xs font-bold uppercase tracking-widest text-brand">Transparent pricing</p><h2 id="business-pricing-title" className="mt-2 text-2xl font-bold sm:text-3xl">Start free. Pay when you need a deliverable.</h2><p className="mt-2 text-sm text-content-secondary">Choose self-service report access or ask us for a separately scoped report.</p>
 <div className="mt-5 grid gap-4 lg:grid-cols-3">
 <article className="flex flex-col rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm"><h3 className="text-lg font-bold">Explore free</h3><p className="mt-2 text-3xl font-bold">₹0</p><p className="mt-3 text-sm text-content-secondary">Try calculations, fictional data, free viewing and blank templates. No subscription needed to explore.</p><Link prefetch={false} href={DEMO} className={secondary+' mt-5 w-full'}>Try demo</Link></article>
 <article className="flex flex-col rounded-2xl border-2 border-brand bg-surface p-5 shadow-sm"><p className="text-xs font-bold text-brand">For repeat reporting</p><h3 className="mt-1 text-lg font-bold">Analyst Pro</h3><p className="mt-2 text-3xl font-bold">₹999<span className="text-base font-normal text-content-secondary"> / month</span></p><p className="mt-3 text-sm text-content-secondary">Eligible official CSV, XLSX and printable business reports plus Pro-marked tools. Manual UPI review, one calendar month after approval.</p><Link prefetch={false} href="/pricing" className={primary+' mt-5 w-full'}>Review Pro &amp; plans</Link></article>
 <article className="flex flex-col rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm"><h3 className="text-lg font-bold">Done-with-you reporting</h3><p className="mt-2 text-3xl font-bold">From ₹999</p><p className="mt-3 text-sm text-content-secondary">Indicative starting quote for a reviewed cash report; e-commerce review from ₹2,499. Confirm data, scope, price and delivery before payment.</p><Link prefetch={false} href="/contact?service=Cash%20%26%20Profit%20Intelligence" className={secondary+' mt-5 w-full'}>Request a scoped report</Link></article>
 </div><p className="mt-3 text-xs text-content-muted">No automatic renewal or instant paid activation. See current terms before payment.</p>
 </section>
}
