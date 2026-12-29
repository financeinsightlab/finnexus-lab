'use client';
import {useState} from 'react';
import type {WorkbookResult} from '@/lib/business-data-workbench';
import ExportButton from './ExportButton';
import {REPORT_PACK_PRESETS,selectReportPackPreset,type PackPresetId} from '@/lib/business-report-presets';

const action='inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-sm font-semibold hover:bg-surface-muted disabled:opacity-50';
export default function ReportPackBuilder({reports,start,asOf,demo}:{reports:WorkbookResult[];start:string;asOf:string;demo:boolean}){
 const [excluded,setExcluded]=useState<string[]>([]),[preset,setPreset]=useState<PackPresetId|null>(null);
 const available=reports.map(r=>r.id),presetMatch=preset?selectReportPackPreset(preset,available):null;
 const chosen=reports.filter(r=>!excluded.includes(r.id));
 function toggle(id:string){setPreset(null);setExcluded(previous=>previous.includes(id)?previous.filter(x=>x!==id):[...previous,id]);}
 return <section aria-labelledby="custom-pack-title" className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
  <h3 id="custom-pack-title" className="text-xl font-bold">Build your custom report pack</h3>
  <p className="mt-2 text-sm text-content-secondary">Pick the calculated reports you need. Only selected reports and their relevant detail rows appear in the XLSX; the PDF contains the selected summaries. Nothing is uploaded.</p>
  <div className="mt-4 flex flex-wrap items-center gap-2"><button type="button" className={action} onClick={()=>{setPreset(null);setExcluded([])}}>Select all reports</button><button type="button" className={action} onClick={()=>{setPreset(null);setExcluded(reports.map(r=>r.id))}}>Clear selection</button><p className="text-sm font-medium text-content-secondary" role="status">{chosen.length} of {reports.length} reports selected</p></div>
  <details className="mt-4 rounded-xl border border-border-subtle p-3"><summary className="cursor-pointer text-sm font-semibold">Use a ready-made report pack</summary><p className="mt-2 text-xs text-content-muted">A preset selects only calculated reports that are available. Missing sections are shown, never invented; review before saving or presenting.</p><div className="mt-3 flex flex-wrap gap-2">{REPORT_PACK_PRESETS.map(p=>{const match=selectReportPackPreset(p.id,available);return <button key={p.id} type="button" className={action} aria-pressed={preset===p.id} disabled={!match.matched.length} onClick={()=>{setPreset(p.id);setExcluded(match.excluded)}}>{p.title} ({match.matched.length}/{p.sections.length} available)</button>})}</div>{presetMatch&&<p role="status" className="mt-2 text-xs text-content-secondary">{presetMatch.missing.length?'Not available in this calculation: '+presetMatch.missing.map(x=>x.label).join(', '):'All preset sections are available.'}</p>}</details>
  <fieldset className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3"><legend className="sr-only">Choose report pack sections</legend>{reports.map(r=><label key={r.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border-subtle p-3 text-sm"><input type="checkbox" checked={!excluded.includes(r.id)} onChange={()=>toggle(r.id)} className="mt-0.5 h-4 w-4 shrink-0 accent-teal-700"/><span><span className="font-semibold text-content-primary">{r.title}</span><span className="block text-xs text-content-muted">{r.rows.length.toLocaleString('en-IN')} rows · {r.metrics.length} metrics</span></span></label>)}</fieldset>
  {chosen.length>0?<div className="mt-4 flex flex-wrap gap-2"><ExportButton className={action} onExport={async()=>{const {exportCombinedWorkbook}=await import('@/lib/business-report-export');exportCombinedWorkbook(chosen,start,asOf,demo)}}>Export selected reports XLSX</ExportButton><ExportButton className={action} onExport={async()=>{const {exportManagementPDF}=await import('@/lib/business-report-export');await exportManagementPDF(chosen,start,asOf,demo)}}>Export selected summaries PDF</ExportButton></div>:<p className="mt-4 text-sm text-content-muted">Select at least one report to export.</p>}
  <p className="mt-3 text-xs text-content-muted">Report viewing and selection are free; official export requires eligible Pro access. {demo?'Fictional sample data.':'Reports use your supplied data.'}</p>
 </section>;
}
