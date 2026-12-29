import type { Metadata } from 'next';
import Link from 'next/link';
import BusinessIntelligence from '@/components/business-solutions/BusinessIntelligence';

export const metadata: Metadata = { title:'Cash & Profit Intelligence',description:'View customer contribution, aging and a conditional 13-week cash scenario using anonymized CSV data processed in the browser.',alternates:{canonical:'/business-solutions/cash-profit'} };
export default function CashProfitPage(){return <div className="wrap py-8 sm:py-12"><Link href="/business-solutions" className="text-sm font-semibold text-brand">← All Business Solutions</Link><header className="my-6 rounded-3xl bg-brand-navy p-7 text-white sm:p-10"><p className="text-sm font-semibold uppercase tracking-wider text-teal-200">Cash &amp; Profit Intelligence</p><h1 className="mt-3 text-3xl font-bold sm:text-5xl">Understand your cash and margin.</h1><p className="mt-3 max-w-3xl text-slate-200">Calculate receivables aging, customer contribution, supplied operating expenses and a conditional cash scenario from your data. Start with a fictional sample or your own standard CSV exports.</p></header><BusinessIntelligence initialMode="cash"/></div>;}
