import type { Metadata } from 'next';
import Link from 'next/link';
import JsonLd, {breadcrumbSchema} from '@/components/seo/JsonLd';
import DataWorkbench from '@/components/business-solutions/DataWorkbench';
import PromotionSlot from '@/components/promotions/PromotionSlot';
export const metadata:Metadata={title:'Excel & CSV Business Data Workbench | Connected Reports',description:'Import spreadsheet exports once, map columns, and calculate connected reports, reconciliation, attribution and financial scenarios. Analyze locally or opt in to a private company dataset history.',alternates:{canonical:'/business-solutions/data-workbench'}};
export default async function DataWorkbenchPage({searchParams}:{searchParams:Promise<{demo?:string|string[]}>}){
  const params=await searchParams;
  const initialDemo=params.demo==='1';
  return (
    <div className="wrap py-8 sm:py-12">
      <JsonLd data={[{'@context':'https://schema.org','@type':'WebPage',name:'Excel and CSV business data workbench',description:'Import spreadsheets locally, map columns, and discover compatible business reports. Optional read-only Google Sheets or Zoho Books import requires site setup and explicit authorization.',url:'https://kunwaranalytics.in/business-solutions/data-workbench'},breadcrumbSchema([{name:'Home',url:'https://kunwaranalytics.in/'},{name:'Business Solutions',url:'https://kunwaranalytics.in/business-solutions'},{name:'Excel and CSV business data workbench',url:'https://kunwaranalytics.in/business-solutions/data-workbench'}])]} />
      <Link href="/business-solutions" prefetch={false} className="text-sm font-semibold text-brand hover:underline">← Business Solutions</Link>
      <header className="my-6 rounded-3xl bg-brand-navy p-5 text-white sm:p-9">
        <p className="text-sm font-semibold uppercase tracking-wider text-teal-200">Connected business intelligence</p>
        <h1 className="mt-3 text-3xl font-bold sm:text-5xl">Excel and CSV business data workbench</h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-200">One workspace for cash, profit, budgets, settlements, inventory, customers, statements and financial planning. Choose a ready-made fictional demo or import your own spreadsheets; no guessed inputs.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          {initialDemo?<a href="#report-results" className="inline-flex min-h-11 items-center rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white hover:bg-teal-800">View calculated demo reports</a>:<Link href="/business-solutions/data-workbench?demo=1#report-results" prefetch={false} className="inline-flex min-h-11 items-center rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white hover:bg-teal-800">Try the live demo</Link>}
          <a href="#source-library" className="inline-flex min-h-11 items-center rounded-xl border border-white/40 px-4 py-3 text-sm font-semibold text-white hover:bg-white/10">Import your own files</a>
        </div>
        <p className="mt-4 text-sm text-slate-200">{initialDemo?'Demo mode: all figures are fictional and calculated using the actual report engine.':'No account needed to calculate local reports. Free viewing; official report exports require eligible paid access.'}</p>
      </header>
      <PromotionSlot slot="CONTENT_TOP" path="/business-solutions/data-workbench"/>
      <DataWorkbench key={initialDemo?'demo':'workspace'} initialDemo={initialDemo}/>
      <PromotionSlot slot="CONTENT_BOTTOM" path="/business-solutions/data-workbench"/>
    </div>
  );
}
