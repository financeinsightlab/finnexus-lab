import type { Metadata } from 'next';
import Link from 'next/link';
import BusinessIntelligence from '@/components/business-solutions/BusinessIntelligence';

export const metadata: Metadata = { title:'E-commerce Profit Intelligence',description:'Analyze multichannel SKU contribution and settlement discrepancies from anonymized order-level CSV files.',alternates:{canonical:'/business-solutions/ecommerce-profit'} };
export default function EcomProfitPage(){return <div className="wrap py-8 sm:py-12"><Link href="/business-solutions" className="text-sm font-semibold text-brand">← All Business Solutions</Link><header className="my-6 rounded-3xl bg-brand-navy p-7 text-white sm:p-10"><p className="text-sm font-semibold uppercase tracking-wider text-teal-200">E-commerce Profit Intelligence</p><h1 className="mt-3 text-3xl font-bold sm:text-5xl">Find the orders that deserve a second look.</h1><p className="mt-3 max-w-3xl text-slate-200">Compare channel and SKU contribution after discounts, refunds and supplied variable costs. Flag differences between expected and received settlements for reconciliation.</p></header><BusinessIntelligence initialMode="ecommerce"/></div>;}
