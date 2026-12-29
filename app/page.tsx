import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { Suspense } from 'react';
import { ArrowRight, FileSpreadsheet, BarChart3, ShieldCheck } from 'lucide-react';
import { BusinessDemoPanel, BusinessProductCards, BusinessOfferCards, BusinessDataAssurance, DEMO, WORKBENCH } from '@/components/business-solutions/BusinessProductShowcase';
import PromotionSlot from '@/components/promotions/PromotionSlot';
import JsonLd from '@/components/seo/JsonLd';

export const metadata: Metadata = {
 title:{absolute:'Kunwar Analytics | Business Finance, Profit & Cash Flow Analytics'},
 description:'Turn your Excel and CSV files into cash, collection, profit, inventory, budget and financial planning reports. Try a working fictional-data demo and review clear pricing.',
 alternates:{canonical:'/'},
 openGraph:{title:'Kunwar Analytics | Business finance analytics',description:'See where your business earns, loses and gets paid. Try actual spreadsheet-powered reports and compare plans.',url:'https://kunwaranalytics.in/',type:'website'},
};

export default function HomePage(){
 return <div className="bg-background text-content-primary">
 <JsonLd data={{'@context':'https://schema.org','@type':'SoftwareApplication',name:'Kunwar Analytics',applicationCategory:'BusinessApplication',operatingSystem:'Web',url:'https://kunwaranalytics.in/',description:'Excel and CSV business analytics, cash and profitability reports, budgeting, inventory and finance models. Fictional demo available without subscription.',offers:{'@type':'Offer',price:'0',priceCurrency:'INR',url:'https://kunwaranalytics.in/pricing',description:'Free report viewing and sample data. Paid export access described on pricing page.'}}}/>
 <section className="border-b border-border-subtle bg-surface-muted">
 <div className="wrap grid gap-7 py-10 sm:py-14 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-12 lg:py-16">
  <div><p className="text-xs font-bold uppercase tracking-[.18em] text-brand">Kunwar Analytics · Business finance</p>
   <h1 id="home-title" className="mt-4 max-w-2xl text-4xl font-bold tracking-tight leading-tight sm:text-5xl lg:text-6xl">Know your cash. Protect your profit. Plan your next move.</h1>
   <p className="mt-5 max-w-xl text-base leading-relaxed text-content-secondary sm:text-lg">Turn the Excel and CSV exports you already have into clear business performance reports. Find overdue payments, unprofitable orders, budget gaps and cash risks without changing accounting software.</p>
   <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap"><Link href={DEMO} prefetch={false} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 font-bold text-white hover:bg-teal-800">Try the live demo free <ArrowRight size={18} aria-hidden/></Link><Link href={WORKBENCH} prefetch={false} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-5 py-3 font-semibold text-content-primary hover:bg-surface-muted">Analyze my own data</Link></div>
   <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-content-secondary"><span>✓ No login for sample demo</span><span>✓ Excel & CSV</span><span>✓ From ₹0</span></div>
   <Link href="#business-pricing" className="mt-4 inline-flex text-sm font-semibold text-brand hover:underline">See exact pricing and access <ArrowRight size={16} className="ml-1" aria-hidden/></Link>
  </div>
  <BusinessDemoPanel/>
 </div>
 </section>
 <div className="wrap space-y-12 py-10 sm:space-y-16 sm:py-14">
  <BusinessProductCards/>
  <Suspense fallback={null}><PromotionSlot slot="HOME_HERO" path="/"/></Suspense>
  <section aria-labelledby="how-title"><p className="text-xs font-bold uppercase tracking-widest text-brand">How it works</p><h2 id="how-title" className="mt-2 text-2xl font-bold sm:text-3xl">From files to a management report</h2><div className="mt-6 grid gap-4 md:grid-cols-3">{[
   {title:'1. Bring your data',desc:'Use local CSV and supported Excel files, or load clearly labelled fictional data.',icon:FileSpreadsheet},
   {title:'2. Validate & analyze',desc:'Map fields; the app calculates compatible reports and shows which inputs are missing.',icon:BarChart3},
   {title:'3. Act & review',desc:'Investigate exceptions and save private versions or export official reports when eligible.',icon:ShieldCheck},
  ].map(p=><article key={p.title} className="rounded-2xl border border-border-subtle bg-surface p-5"><p.icon size={24} className="text-brand" aria-hidden/><h3 className="mt-3 text-lg font-bold">{p.title}</h3><p className="mt-2 text-sm leading-relaxed text-content-secondary">{p.desc}</p></article>)}</div></section>
  <Suspense fallback={null}><PromotionSlot slot="HOME_SECTION" path="/"/></Suspense>
  <BusinessOfferCards/>
  <BusinessDataAssurance/>
  <section className="rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6"><div className="flex flex-wrap items-center gap-4"><Image src="/images/sumit-singh-384.webp" alt="" width={72} height={72} className="h-16 w-16 rounded-xl object-cover" unoptimized/><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-brand">Built by Kunwar Analytics</p><h2 className="mt-1 text-lg font-bold">Need help turning your data into a report?</h2><p className="mt-1 text-sm text-content-secondary">Speak with <Link href="/about#founder" prefetch={false} className="font-semibold text-brand hover:underline">Sumit Singh</Link> about a clearly defined business reporting or analytics project.</p></div><Link href="/contact" prefetch={false} className="rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white hover:bg-teal-800">Contact us</Link></div></section>
  <Suspense fallback={null}><PromotionSlot slot="CTA_SECTION" path="/"/></Suspense>
  <Suspense fallback={null}><PromotionSlot slot="FOOTER" path="/"/></Suspense>
 </div>
 </div>;
}
