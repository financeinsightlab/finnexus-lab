'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {addConnectorEvent,type ConnectedSourceInput,type ConnectorEvent} from '@/lib/business-source-refresh';
import ConnectorEventLog from './ConnectorEventLog';
type Status={configured:boolean;signedIn:boolean;pilotOnly:true;eligible:boolean;shop:string|null;connected:boolean};
type Kind='orders'|'products';
const btn='rounded-xl border border-border-subtle px-3 py-2.5 text-sm font-semibold hover:bg-surface disabled:opacity-50';
const endpoint='/api/business-solutions/shopify';
export default function ShopifyConnectorPanel({onImport}:{onImport:(data:ConnectedSourceInput)=>boolean}){
 const [status,setStatus]=useState<Status|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[consent,setConsent]=useState(false);
 const [events,setEvents]=useState<ConnectorEvent[]>([]);
 function record(operation:string,status:'success'|'error'){setEvents(old=>addConnectorEvent(old,{time:new Date().toISOString(),operation,status}));}
 useEffect(()=>{let live=true;fetch(endpoint,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Shopify status unavailable.');return r.json();}).then((d:Status)=>{if(!live)return;setStatus(d);const outcome=new URLSearchParams(location.search).get('shopify');if(outcome==='failed')setMessage('Shopify authorization did not complete. Reconnect when eligible.');if(outcome==='connected')setMessage(d.connected?'Shopify test-store session authorized. Verify the connection before importing.':'Shopify session is not connected.');}).catch(()=>{if(live)setMessage('Shopify status unavailable. Use a native export.');});return()=>{live=false;};},[]);
 async function perform(action:'connect'|'check'|'disconnect'|'import',kind?:Kind){
  setBusy(true);setMessage('');
  const operation=action==='import'?'Import '+kind:action==='connect'?'Authorize store':action==='disconnect'?'Disconnect session':'Verify Shopify connection';
  try{
   const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,kind,consent})}),d=await r.json();
   if(!r.ok)throw Error(d.error??'Shopify request failed.');
   if(action==='connect'){
    const target=new URL(d.url);
    if(!status?.shop||target.protocol!=='https:'||target.hostname!==status.shop||target.port||target.username||target.password||target.pathname!=='/admin/oauth/authorize')throw Error('Unexpected Shopify authorization destination.');
    location.assign(target.toString());return;
   }
   if(action==='disconnect'){setStatus(s=>s?{...s,connected:false}:s);setConsent(false);setMessage('Shopify session disconnected. Remove the app in Shopify to revoke its access.');}
   if(action==='check'){if(d.shop!==status?.shop)throw Error('Unexpected store response.');setMessage('Read-only Shopify store check passed.');}
   if(action==='import'){
    if(!Number.isInteger(d.count)||d.count<0||typeof d.csv!=='string'||typeof d.name!=='string'||typeof d.asOf!=='string')throw Error('Invalid Shopify snapshot.');
    if(d.count===0){record(operation,'success');setMessage('No permitted '+kind+' were returned. No empty dataset has been added.');setConsent(false);return;}
    if(!onImport({name:d.name,csv:d.csv,source:{kind:'shopify',importedAt:new Date().toISOString(),snapshotAsOf:d.asOf}}))throw Error('Source could not be added. Review the active workspace.');
    setMessage(d.count+' '+kind+' imported from the pilot store. Review the source and calculate again. No saved versions changed.');setConsent(false);
   }
   record(operation,'success');
  }catch(e){record(operation,'error');setMessage(e instanceof Error?e.message:'Shopify request unsuccessful.');}
  finally{setBusy(false);}
 }
 return <article className="rounded-xl bg-surface-muted p-4">
  <h4 className="font-semibold">Shopify · read-only test-store pilot</h4>
  <p className="mt-1 text-xs text-content-secondary">Invited test store only, not a public merchant integration. Manually import up to 50 orders created in the last 30 days (up to 30 line items per order) or 250 products. No customer contact details, write access, payments or background sync. Pilot orders are sample data, not actual revenue. Data stays temporary, is not used for AI training and must not be mixed with other organizations or real imports. For larger or historical datasets use the native CSV export below.</p>
  {!status&&!message&&<p className="mt-2 text-xs">Checking availability…</p>}
  {status&&!status.configured?<p className="mt-2 text-sm text-content-muted">Site administrator setup and provider authorization are pending. Native exports remain available.</p>:status&&!status.eligible?<p className="mt-2 text-sm text-content-secondary">This account is not eligible for the Shopify test-store pilot. {!status.signedIn&&<>If invited, <Link href="/auth/signin?callbackUrl=%2Fbusiness-solutions%2Fdata-workbench" className="font-bold text-brand">sign in</Link>. </>}Use a native file export instead.</p>:status?.eligible&&<div className="mt-3 space-y-3">
   <p className="text-xs text-content-muted">Configured test store: {status.shop}</p>
   <label className="flex items-start gap-2 text-xs font-semibold"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/>I own or have explicit permission to read and import the selected test-store data.</label>
   {status.connected?<div className="flex flex-wrap gap-2">
    <button className={btn} disabled={busy} onClick={()=>void perform('check')}>Verify Shopify connection</button>
    <button className={btn} disabled={busy||!consent} onClick={()=>void perform('import','orders')}>Import recent test orders</button>
    <button className={btn} disabled={busy||!consent} onClick={()=>void perform('import','products')}>Import product catalog</button>
    <button className={btn} disabled={busy} onClick={()=>void perform('disconnect')}>Disconnect Shopify session</button>
   </div>:<button className={btn} disabled={busy||!consent} onClick={()=>void perform('connect')}>Authorize Shopify test store</button>}
  </div>}
  <ConnectorEventLog events={events}/>
  {message&&<p role="status" className="mt-2 text-sm text-content-secondary">{message}</p>}{busy&&<p role="status" className="text-xs">Working…</p>}
 </article>;
}
