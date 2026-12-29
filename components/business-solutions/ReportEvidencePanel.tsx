'use client';
import {useState} from 'react';
import {answerReportQuestion} from '@/lib/business-report-evidence';
import type {WorkbookResult} from '@/lib/business-data-workbench';
export default function ReportEvidencePanel({reports}:{reports:WorkbookResult[]}){
 const [id,setId]=useState(''),[question,setQuestion]=useState(''),[asked,setAsked]=useState('');
 const report=reports.find(r=>r.id===id)??reports[0];
 const answer=report&&asked?answerReportQuestion(report,asked):null;
 if(!report)return null;
 return <details className="rounded-2xl border border-border-subtle bg-surface p-5"><summary className="cursor-pointer font-bold text-lg">Ask about calculated reports</summary><p className="mt-2 text-sm text-content-secondary">Local evidence assistant: look up a report metric or existing review actions. No private raw data leaves your browser; this is a limited rules-based lookup, not a general AI prediction.</p>
 <form className="mt-4 space-y-3" onSubmit={e=>{e.preventDefault();setAsked(question);}}>
 <label className="block text-xs font-semibold">Evidence report<select className="mt-1 w-full rounded-xl border border-border-subtle bg-surface p-3 text-sm" value={report.id} onChange={e=>{setId(e.target.value);setAsked('');setQuestion('');}}>{reports.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
 <div className="flex flex-wrap gap-2">{report.metrics.map(([k])=><button key={k} className="rounded-full border border-border-subtle px-3 py-1.5 text-xs hover:bg-surface-muted" type="button" onClick={()=>{setQuestion('What is '+k+'?');setAsked('What is '+k+'?');}}>{k}</button>)}<button type="button" className="rounded-full border border-border-subtle px-3 py-1.5 text-xs hover:bg-surface-muted" onClick={()=>{setQuestion('What should I review?');setAsked('What should I review?');}}>Review actions</button></div>
 <label className="block text-xs font-semibold">Question about selected report<input className="mt-1 w-full rounded-xl border border-border-subtle bg-surface p-3 text-sm" value={question} onChange={e=>{setQuestion(e.target.value);setAsked('');}} maxLength={200} placeholder="What is Net sales?"/></label>
 <button type="submit" className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50" disabled={!question.trim()}>Find report evidence</button>
 </form>
 {answer&&<div className="mt-4 rounded-xl bg-surface-muted p-4" role="status"><p className="text-sm font-semibold">{answer.text}</p>{answer.evidence.length>0&&<ul className="mt-2 text-xs text-content-secondary space-y-1">{answer.evidence.map((s,i)=><li key={i}>Source: {s}</li>)}</ul>}<p className="mt-2 text-xs text-content-muted">Method and limitations: {answer.note}</p><a className="mt-3 inline-block text-xs font-semibold text-brand underline" href={'#report-'+report.id}>Open source report</a></div>}
 </details>;
}
