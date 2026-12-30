'use client';
import {SCHEMAS,type DatasetSchema} from '@/lib/business-data-workbench';
import {PROVIDER_EXPORT_GUIDES} from '@/lib/business-provider-export-guides';

export default function ProviderExportGuide({onTemplate}:{onTemplate:(id:DatasetSchema)=>void}){
 return <details id="manual-provider-exports" className="mt-4 scroll-mt-24 rounded-xl border border-border-subtle bg-surface p-4">
  <summary className="cursor-pointer font-semibold">Amazon, Flipkart and QuickBooks · manual export guides</summary>
  <p className="mt-2 text-sm text-content-secondary">Use authorized CSV, Excel or TSV files only. The blank templates below are Kunwar Analytics input schemas, not provider-native headers. Prepare a flat working copy with one header row, upload it, review the field mappings, and run the matching report. No provider login, automatic import, or paid API is used.</p>
  <p className="mt-2 text-xs text-content-secondary">Keep identifiers as text. Use valid YYYY-MM-DD dates (or the explicit accounting date-format selector), exact amounts with up to two decimal places, and preserve signs and currencies. A missing amount is not zero. Reconcile every prepared source to the original report; if a required value or identifier cannot be verified, stop and resolve it before calculation.</p>
  <div className="mt-4 grid gap-3 lg:grid-cols-2">
   {PROVIDER_EXPORT_GUIDES.map(guide=><article key={guide.provider} className="min-w-0 rounded-xl bg-surface-muted p-4">
    <h3 className="font-bold">{guide.provider}</h3><p className="mt-1 text-xs text-content-muted">Manual export only</p>
    <p className="mt-2 text-sm font-semibold">{guide.reports}</p>
    <ol className="mt-2 list-decimal space-y-2 pl-5 text-xs text-content-secondary">{guide.preparation.map(step=><li key={step}>{step}</li>)}</ol>
    <p className="mt-3 text-xs font-semibold text-content-secondary">{guide.caution}</p>
    <a href={guide.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-xs font-semibold text-brand underline">Official report documentation</a>
    <div className="mt-3 flex flex-wrap gap-2">{guide.templates.map(id=><button type="button" key={id} onClick={()=>onTemplate(id)} className="max-w-full break-words rounded-lg border border-border-subtle bg-surface p-2 text-left text-xs font-semibold">{SCHEMAS.find(s=>s.id===id)?.title??id} ↓</button>)}</div>
   </article>)}
  </div>
 </details>;
}
