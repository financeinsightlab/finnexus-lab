'use client';
import {useMemo,useState} from 'react';
import type {WorkbookResult} from '@/lib/business-data-workbench';
import {customerLtvScenario,type CustomerLtvInputs} from '@/lib/customer-ltv-scenario';
const money=(n:number)=>n.toLocaleString('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});
const fields:{key:keyof CustomerLtvInputs;label:string;note:string}[]=[
 {key:'monthlyContribution',label:'Monthly contribution per active customer (INR)',note:'After direct costs, before acquisition cost.'},
 {key:'monthlyRetentionPct',label:'Monthly retention assumption (%)',note:'Share remaining active each month (0–100).'},
 {key:'acquisitionCost',label:'Acquisition cost per customer (INR)',note:'Use your measured CAC or a clearly chosen estimate.'},
 {key:'horizonMonths',label:'Forecast horizon (months)',note:'1 to 36 months.'},
 {key:'annualDiscountPct',label:'Annual discount rate (%)',note:'Optional present-value assumption (0–100).'}
];
export default function CustomerLtvScenario({report}:{report?:WorkbookResult}){
 const [inputs,setInputs]=useState<CustomerLtvInputs>({monthlyContribution:'',monthlyRetentionPct:'',acquisitionCost:'',horizonMonths:'12',annualDiscountPct:'0'});
 const [calculated,setCalculated]=useState<CustomerLtvInputs|null>(null);
 const observed=report?.details?.find(d=>d.id==='customer-cac-payback')?.rows.find(r=>r[0]==='Average reported CAC INR')?.[1];
 const result=useMemo(()=>{if(!calculated)return null;try{return {value:customerLtvScenario(calculated),error:''};}catch(e){return {value:null,error:e instanceof Error?e.message:'Invalid scenario'};}},[calculated]);
 const value=result?.value;
 return <section aria-labelledby="ltv-scenario-title" className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
  <h3 id="ltv-scenario-title" className="text-xl font-bold">Customer lifetime contribution &amp; CAC scenario</h3>
  <p className="mt-2 text-sm text-content-secondary">Estimate contribution and acquisition payback from explicit retention, contribution and discount assumptions. This is a scenario, not a fitted or guaranteed LTV prediction. It uses the chosen horizon, not an infinite customer lifetime.</p>
  {typeof observed==='number'&&<div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-surface-muted p-3 text-xs"><span>Observed average reported CAC: <strong>{money(observed)}</strong> (only customers with supplied acquisition cost).</span><button type="button" className="font-semibold text-brand underline" onClick={()=>{setInputs(p=>({...p,acquisitionCost:observed.toFixed(2)}));setCalculated(null);}}>Use observed CAC</button></div>}
  <form onSubmit={e=>{e.preventDefault();setCalculated({...inputs});}} className="mt-4 space-y-3"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{fields.map(f=><label key={f.key} className="text-xs font-semibold text-content-primary">{f.label}<input className="mt-1 w-full rounded-lg border border-border-subtle bg-surface p-3 text-sm" inputMode="decimal" value={inputs[f.key]} required onChange={e=>{setInputs(p=>({...p,[f.key]:e.target.value}));setCalculated(null);}}/><span className="mt-1 block text-xs font-normal text-content-muted">{f.note}</span></label>)}</div><button type="submit" className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800">Calculate LTV scenario</button></form>
  {result?.error&&<p role="alert" className="mt-3 text-sm text-error">{result.error}</p>}
  {value&&<div className="mt-5 space-y-4"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[['Discounted contribution LTV',money(value.discountedLtv)],['After acquisition cost (discounted)',money(value.discountedNetAfterCac)],['LTV : CAC',value.ltvCac===null?'N/A':value.ltvCac.toFixed(2)+'×'],['Undiscounted acquisition payback',value.paybackMonth===null?'Not observed within scenario':value.paybackMonth+' month(s)']].map(([label,v])=><article key={label} className="rounded-xl bg-surface-muted p-4"><p className="text-xs text-content-muted">{label}</p><strong className="mt-1 block text-xl break-words">{v}</strong></article>)}</div><div className="overflow-x-auto"><table className="w-full min-w-[510px] text-sm"><thead><tr className="border-b border-border-subtle text-left">{['Month','Expected active %','Contribution','Present value','Cumulative after acquisition'].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{value.rows.map(r=><tr key={r.month} className="border-b border-border-subtle"><td className="p-2">{r.month}</td><td className="p-2">{r.survivalPct.toFixed(1)}%</td><td className="p-2">{money(r.expectedContribution)}</td><td className="p-2">{money(r.discountedContribution)}</td><td className="p-2">{money(r.cumulativeNet)}</td></tr>)}</tbody></table></div><p className="text-xs text-content-muted">Month 1 is an active customer; later survival follows monthly retention raised to months since acquisition. Discount is converted from annual effective rate. No future activity is inferred from uploaded history.</p></div>}
 </section>;
}
