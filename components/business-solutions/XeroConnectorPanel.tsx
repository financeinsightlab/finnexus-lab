'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {addConnectorEvent,type ConnectorEvent,type ConnectedSourceInput} from '@/lib/business-source-refresh';
import ConnectorEventLog from './ConnectorEventLog';
type Status={configured:boolean;signedIn:boolean;connected:boolean;eligible:boolean;organization:string|null;pilotOnly:boolean};
const btn='rounded-xl border border-border-subtle px-3 py-2.5 text-sm font-semibold hover:bg-surface disabled:opacity-50';
const endpoint='/api/business-solutions/xero';
export default function XeroConnectorPanel({onImport}:{onImport:(data:ConnectedSourceInput)=>boolean}){
 const [status,setStatus]=useState<Status|null>(null),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[events,setEvents]=useState<ConnectorEvent[]>([]);
 const record=(operation:string,status:'success'|'error')=>setEvents(old=>addConnectorEvent(old,{time:new Date().toISOString(),operation,status}));
 useEffect(()=>{let live=true;fetch(endpoint,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then((d:Status)=>{if(live){setStatus(d);const result=new URLSearchParams(location.search).get('xero');if(result==='failed')setMessage('Xero authorization did not complete. Select only the invited demo company.');else if(result==='connected'&&d.connected)setMessage('Xero demo authorized for this session.');}}).catch(()=>{if(live)setMessage('Xero status unavailable. Use a file export.');});return()=>{live=false};},[]);
 async function run(action:'connect'|'disconnect'|'import'|'check',kind?:'receivable'|'payable'){
  setBusy(true);setMessage('');const label=action==='check'?'Check Xero session':action==='connect'?'Authorize Xero demo':action==='disconnect'?'Disconnect Xero demo':kind==='payable'?'Import demo bills':'Import demo invoices';
  try{
   if(action==='check'){const r=await fetch(endpoint,{cache:'no-store'});if(!r.ok)throw Error('Status unavailable.');const d=await r.json() as Status;setStatus(d);setMessage(d.connected?'Xero demo session is connected.':'Xero demo session is not connected.');record(label,'success');return;}
   const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,kind,consent})});const d=await r.json();if(!r.ok)throw Error(d.error??'Xero request failed.');
   if(action==='connect'){const u=new URL(d.url);if(u.origin!=='https://login.xero.com'||u.pathname!=='/identity/connect/authorize')throw Error('Unexpected authorization destination.');location.assign(u.toString());return;}
   if(action==='disconnect'){setStatus(s=>s?{...s,connected:false,organization:null}:s);setConsent(false);setMessage(d.revoked?'Xero demo disconnected and provider connection removed.':'Local Xero session removed. Remove the connection from Xero Connected Apps if still listed.');record(label,d.revoked?'success':'error');return;}
   if(typeof d.csv!=='string'||typeof d.name!=='string'||typeof d.asOf!=='string'||!Number.isInteger(d.count)||d.count<0)throw Error('Invalid snapshot response.');
   if(d.count===0){record(label,'success');setMessage('No open items returned. No empty ledger was created.');return;}
   if(!onImport({name:d.name,csv:d.csv,asOf:d.asOf,source:{kind:'xero',importedAt:new Date().toISOString(),snapshotAsOf:d.asOf}}))throw Error('Could not add the temporary snapshot. Existing datasets are unchanged.');
   record(label,'success');setMessage(d.count+' fictional open documents loaded as of '+d.asOf+'. Counterparties and document IDs are pseudonymized; review mapping and calculate. This is demo data, not real business sales.');
  }catch(e){record(label,'error');setMessage(e instanceof Error?e.message:'Xero request failed.');}finally{setBusy(false);}
 }
 return <article className="rounded-xl bg-surface-muted p-4"><h4 className="font-semibold">Xero - private read-only demo pilot</h4><p className="mt-1 text-xs text-content-secondary">Invited account and official fictional Demo Company (Global) only. Current invoice and bill balances, up to 500 authorized documents in original currency. No write scope, no refresh token, no background sync. Contact names and raw identifiers are not retained. No AI-provider transmission, AI training, bots or screen scraping in Xero.</p>
 {!status&&!message&&<p className="mt-2 text-xs">Checking availability...</p>}
 {status&&!status.configured?<p className="mt-2 text-sm text-content-muted">Xero pilot setup required. Use an exported open-items ledger meanwhile.</p>:status&&!status.signedIn?<p className="mt-2 text-sm"><Link href="/auth/signin?callbackUrl=%2Fbusiness-solutions%2Fdata-workbench" className="font-bold text-brand">Sign in</Link> if invited.</p>:status&&!status.eligible?<p className="mt-2 text-sm">This account is not invited to the Xero demo pilot. Use Excel/CSV.</p>:status&&<div className="mt-3 space-y-3"><label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>I authorize read-only access and temporary import of fictional Xero demo balances. I will not connect a real organization.</label>
 {status.connected?<><p className="text-xs font-semibold">Connected: {status.organization}</p><div className="flex flex-wrap gap-2"><button className={btn} disabled={busy||!consent} onClick={()=>void run('import','receivable')}>Import Xero demo invoices</button><button className={btn} disabled={busy||!consent} onClick={()=>void run('import','payable')}>Import Xero demo bills</button><button className={btn} disabled={busy} onClick={()=>void run('disconnect')}>Disconnect Xero demo</button></div></>:<button className={btn} disabled={busy||!consent} onClick={()=>void run('connect')}>Authorize Xero demo</button>}
 <button className={btn} disabled={busy} onClick={()=>void run('check')}>Check Xero connection status</button></div>}
 <ConnectorEventLog events={events}/>{message&&<p role="status" className="mt-2 text-sm text-content-secondary">{message}</p>}{busy&&<p role="status" className="text-xs">Working...</p>}</article>;
}
