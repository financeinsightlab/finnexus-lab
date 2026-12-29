'use client';
import {useState} from 'react';
import type {WorkbookResult} from '@/lib/business-data-workbench';
import {dashboardMetrics,dashboardPinKey,parseDashboardLayout,resolvedDashboardLayout,DASHBOARD_LAYOUT_KEY,MAX_DASHBOARD_PINS,type DashboardPin} from '@/lib/business-dashboard-layout';
const btn='rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm font-semibold hover:bg-surface-muted disabled:opacity-50';
export default function CustomDashboardBuilder({reports}:{reports:WorkbookResult[]}){
 const options=dashboardMetrics(reports);
 const [pins,setPins]=useState<DashboardPin[]>([]);
 const [notice,setNotice]=useState('');
 const resolved=resolvedDashboardLayout(pins,reports);
 const missing=pins.length-resolved.length;
 const pinned=new Set(pins.map(dashboardPinKey));
 function toggle(pin:DashboardPin){const key=dashboardPinKey(pin);setPins(prev=>prev.some(p=>dashboardPinKey(p)===key)?prev.filter(p=>dashboardPinKey(p)!==key):parseDashboardLayout([...prev,pin]));setNotice('');}
 function save(){try{localStorage.setItem(DASHBOARD_LAYOUT_KEY,JSON.stringify(parseDashboardLayout(pins)));setNotice('Layout saved on this browser. No report values or customer data saved.');}catch{setNotice('This browser could not save the layout.');}}
 function restore(){try{const raw=localStorage.getItem(DASHBOARD_LAYOUT_KEY);if(!raw){setNotice('No saved layout in this browser.');return;}setPins(parseDashboardLayout(JSON.parse(raw)));setNotice('Saved layout restored using current calculated values.');}catch{setNotice('Saved layout could not be restored.');}}
 function removeSaved(){try{localStorage.removeItem(DASHBOARD_LAYOUT_KEY);setNotice('Saved layout removed from this browser.');}catch{setNotice('Could not remove the saved layout.');}}
 return <section aria-labelledby="custom-dashboard-title" className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
  <div><h3 id="custom-dashboard-title" className="text-xl font-bold">Build your KPI dashboard</h3><p className="mt-2 text-sm text-content-secondary">Pin up to {MAX_DASHBOARD_PINS} calculated metrics from any connected report. This view uses the current calculated figures, not stale saved values.</p></div>
  <div className="mt-4 flex flex-wrap items-center gap-2"><button type="button" className={btn} disabled={!pins.length} onClick={save}>Save layout to this browser</button><button type="button" className={btn} onClick={restore}>Restore saved layout</button><button type="button" className={btn} onClick={()=>{setPins([]);setNotice('Dashboard cleared.');}}>Clear dashboard</button><button type="button" className={btn} onClick={removeSaved}>Remove saved layout</button><p className="text-sm text-content-secondary">{pins.length} / {MAX_DASHBOARD_PINS} KPIs pinned</p></div>
  {notice&&<p role="status" className="mt-3 text-sm text-content-secondary">{notice}</p>}
  {missing>0&&<p className="mt-3 text-xs text-content-muted">{missing} saved metric(s) are unavailable for the current source. Import compatible data or unpin; no figures are invented.</p>}
  {resolved.length>0?<div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{resolved.map(m=><article key={dashboardPinKey(m)} className="rounded-xl border border-border-subtle bg-surface-muted p-4"><p className="text-xs text-content-muted">{m.reportTitle}</p><h4 className="mt-1 text-sm font-semibold">{m.metric}</h4><p className="mt-2 break-words text-2xl font-bold tabular-nums">{m.value}</p><button type="button" aria-label={'Unpin '+m.metric+' from '+m.reportTitle} onClick={()=>toggle(m)} className="mt-3 text-xs font-semibold text-brand hover:underline">Unpin metric</button></article>)}</div>:<p className="mt-4 rounded-xl bg-surface-muted p-4 text-sm text-content-secondary">Choose metrics below to create your personal KPI view.</p>}
  <details className="mt-4 rounded-xl border border-border-subtle p-3"><summary className="cursor-pointer text-sm font-semibold">Choose metrics from current reports</summary><fieldset className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3"><legend className="sr-only">Pin calculated KPIs</legend>{options.map(m=><label key={dashboardPinKey(m)} className="flex items-start gap-2 rounded-lg border border-border-subtle p-2 text-sm"><input type="checkbox" checked={pinned.has(dashboardPinKey(m))} disabled={!pinned.has(dashboardPinKey(m))&&pins.length>=MAX_DASHBOARD_PINS} onChange={()=>toggle(m)} className="mt-1 accent-teal-700"/><span><strong className="block text-content-primary">{m.metric}</strong><span className="text-xs text-content-muted">{m.reportTitle}</span></span></label>)}</fieldset></details>
  <p className="mt-3 text-xs text-content-muted">Saving is optional and stores metric identifiers only on this browser, not financial figures. Cross-device views and alerts are not yet available here.</p>
 </section>;
}
