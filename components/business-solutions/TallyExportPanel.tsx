'use client';
import {useState} from 'react';
import {decodeTallyExport,monthEnd,prepareTallyXML} from '@/lib/business-tally-export';
import {money,MAX_FILE_BYTES} from '@/lib/business-intelligence';
import type {LocalDataset} from '@/lib/business-data-workbench';
const field='w-full min-w-0 rounded-xl border border-border-subtle bg-surface p-2.5 text-sm';
export default function TallyExportPanel({disabled,onAdd}:{disabled:boolean;onAdd:(data:LocalDataset,asOf:string)=>boolean}){
 const [expanded,setExpanded]=useState(false),[file,setFile]=useState<File|null>(null),[period,setPeriod]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState<ReturnType<typeof prepareTallyXML>|null>(null);
 function reset(){setResult(null);setError('');}
 async function preview(){
  reset();if(!file||!confirmed)return;
  setBusy(true);
  try{if(!/\.xml$/i.test(file.name)||file.size>MAX_FILE_BYTES)throw Error('Choose a Tally XML file up to 2 MB.');
   const prepared=prepareTallyXML(decodeTallyExport(await file.arrayBuffer()),period);setResult(prepared);
  }catch(e){setError(e instanceof Error?e.message:'Unable to prepare Tally XML.');}
  finally{setBusy(false);}
 }
 let cutoff='';try{if(period)cutoff=monthEnd(period);}catch{/* explanatory validation is shown on preview */}
 return <section className="mt-4 rounded-xl border border-border-subtle bg-surface p-4" aria-labelledby="tally-export-title">
  <h3 id="tally-export-title" className="font-semibold text-content-primary">TallyPrime · read-only file import</h3>
  <p className="mt-2 text-sm text-content-secondary">Analyze closing balances from a supported local Tally XML export. Nothing connects to your accounting server or writes to your books. Your file stays in the current browser session unless you explicitly save the prepared CSV.</p>
  <button type="button" className="mt-3 rounded-xl border border-border-subtle px-4 py-2.5 text-sm font-semibold" aria-expanded={expanded} disabled={busy} onClick={()=>{setExpanded(x=>!x);reset();}}>{expanded?'Hide Tally import':'Import Tally closing balances'}</button>
  {expanded&&<div className="mt-4 space-y-3">
   <ol className="list-decimal space-y-1 pl-5 text-sm text-content-secondary">
    <li>In TallyPrime, open Trial Balance and switch to ledger-wise view. Choose the month-end date and base-currency INR closing balances, not period movements, rounded figures or opening balances.</li>
    <li>Export the ledger detail as XML using TallyPrime’s export option. Keep group subtotals out of the file. An explicit final Grand Total row is accepted only if it reconciles to the ledger rows. If using a ledger collection instead, require explicit signed CLOSINGBALANCE fields for every ledger. <a className="font-semibold underline" href="https://help.tallysolutions.com/export-data-in-tally/" target="_blank" rel="noreferrer">Official export instructions</a>.</li>
    <li>Choose the exported file below, confirm the source month and inspect the ledger count and both totals before adding it. If XML format is not supported, use Tally’s Excel detail export and the Trial Balance template in the workflow guide.</li>
   </ol>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="text-xs font-semibold">Tally XML file<input type="file" accept=".xml,text/xml,application/xml" aria-label="Tally XML file" className={field+' mt-1'} disabled={busy} onChange={e=>{setFile(e.target.files?.[0]??null);setConfirmed(false);reset()}}/></label>
    <label className="text-xs font-semibold">Closing month<input type="month" min="1900-01" max="2099-12" aria-label="Tally closing month" className={field+' mt-1'} value={period} disabled={busy} onChange={e=>{setPeriod(e.target.value);setConfirmed(false);reset()}}/></label>
   </div>
   {cutoff&&<p className="text-xs text-content-secondary">Declared month-end snapshot: {cutoff}. Confirm it matches the actual export.</p>}
   <label className="flex items-start gap-2 text-sm text-content-primary"><input type="checkbox" className="mt-1" checked={confirmed} disabled={busy} onChange={e=>{setConfirmed(e.target.checked);reset()}}/><span>I confirm this is one company, one month-end, INR at full precision, one actual ledger per row; no group totals, duplicate or opening balances.</span></label>
   <button type="button" disabled={!file||!cutoff||!confirmed||busy} onClick={()=>void preview()} className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy?'Reading locally…':'Preview Tally closing balances'}</button>
   {error&&<p role="alert" className="text-sm text-error">{error}</p>}
   {result&&<div className="rounded-xl bg-surface-muted p-4 space-y-2">
    <p role="status" className="font-semibold">{result.count.toLocaleString('en-IN')} ledger rows validated · {result.asOf}</p>
    <dl className="grid gap-2 sm:grid-cols-3 text-sm"><div><dt>Closing debit</dt><dd className="font-bold">{money(result.debit)}</dd></div><div><dt>Closing credit</dt><dd className="font-bold">{money(result.credit)}</dd></div><div><dt>Debit minus credit</dt><dd className="font-bold">{money(result.difference)}</dd></div></dl>
    <p className="text-xs text-content-secondary">{result.difference!==0?'The source is not balanced; investigate differences before relying on the amounts. ':'Reconcile these totals to the original Tally report before relying on them. '}Normal side remains UNKNOWN; no account classification or completeness inferred.</p>
    <button type="button" disabled={disabled||busy} className="rounded-xl border border-border-subtle px-4 py-2 text-sm font-semibold disabled:opacity-50" onClick={()=>{if(onAdd({name:'Tally closing balances · '+period,csv:result.csv,source:{kind:'csv',importedAt:new Date().toISOString(),snapshotAsOf:result.asOf}},result.asOf)){setResult(null);setExpanded(false);}}}>Add prepared Tally trial balance</button>
    {disabled&&<p className="text-xs text-content-secondary">The local workspace already has 12 datasets. Clear or make room before adding another.</p>}
   </div>}
  </div>}
 </section>;
}
