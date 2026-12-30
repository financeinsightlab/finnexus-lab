'use client';
import {useMemo,useState} from 'react';
import {inspectSourceQuality} from '@/lib/business-source-quality';
import NumericQualityPanel from './NumericQualityPanel';
import DateCoveragePanel from './DateCoveragePanel';
import ControlTotalPanel from './ControlTotalPanel';
import type {DatasetSchema,LocalDataset} from '@/lib/business-data-workbench';
export default function SourceQualityPanel({datasets,selected,asOf}:{datasets:LocalDataset[];selected:Partial<Record<DatasetSchema,number>>;asOf:string}){
 const [open,setOpen]=useState(false);
 const checks=useMemo(()=>open?inspectSourceQuality(datasets,selected,asOf):[],[open,datasets,selected,asOf]);
 const review=checks.filter(r=>r.error||r.duplicateRows||r.blankRequiredRows||r.dateMismatch||r.missingColumns.length).length;
 return <section aria-labelledby="source-quality-title" className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
 <h3 id="source-quality-title" className="text-lg font-bold">Data quality and source coverage</h3><p className="text-sm text-content-secondary mt-2">Review CSV structure, repeated identical rows, blanks in mapped fields and connector snapshot mismatch before calculating. This flags potential issues, not proof of accounting accuracy. No rows are modified or sent outside the browser.</p>
 <button type="button" onClick={()=>setOpen(o=>!o)} className="mt-3 rounded-xl border border-border-subtle px-4 py-2.5 text-sm font-semibold hover:bg-surface-muted">{open?'Hide source checks':'Inspect data quality'}</button>
 {open&&<div className="mt-4 space-y-3"><p role="status" className="text-sm font-semibold">{review} of {checks.length} sources need review; {checks.length-review} pass these limited structural checks.</p>{checks.map((r,i)=><article key={i} className="rounded-xl bg-surface-muted p-4"><h4 className="font-bold break-all">{r.name}</h4><p className="mt-1 text-xs text-content-muted">{r.rows} records · {r.columns} columns · {r.roleNames.length?r.roleNames.join(', '):'No selected calculation role'}</p>{r.error?<p className="text-sm text-error mt-2">{r.error}</p>:<dl className="mt-3 grid gap-2 grid-cols-2 lg:grid-cols-4">{[['Repeated rows',String(r.duplicateRows)],['Rows with mapped blanks',String(r.blankRequiredRows)],['Blank mapped cells',String(r.blankRequiredCells)],['Missing mapped columns',r.missingColumns.join(', ')||'None']].map(([k,v])=><div key={k}><dt className="text-xs text-content-muted">{k}</dt><dd className="font-semibold text-sm break-words">{v}</dd></div>)}</dl>}
 <p className="text-xs mt-3 text-content-secondary">{r.snapshot?(r.dateMismatch?'Review snapshot '+r.snapshot+' vs report date '+asOf:'Declared snapshot matches report date '+asOf):'Source coverage date not independently verified.'} {r.importedAt?'Recorded import: '+r.importedAt+'.':''}</p></article>)}
 <p className="text-xs text-content-muted">Repeated rows may be legitimate transactions. Mapped blanks may be permitted for specific adjustment fields. Do not delete or fill data merely to remove a flag; reconcile against the original source. Existing validation still runs when calculating reports.</p><NumericQualityPanel datasets={datasets}/><DateCoveragePanel datasets={datasets} asOf={asOf}/><ControlTotalPanel datasets={datasets} asOf={asOf}/></div>}
 </section>;
}
