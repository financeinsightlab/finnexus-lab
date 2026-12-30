'use client';

import {useRef,useState} from 'react';
import Link from 'next/link';
import {DATASET_CONSENT_VERSION,DATASET_FILE_LIMIT,type DatasetProfile,type SavedDataset} from '@/lib/business-dataset-policy';
import {binaryToBase64,compareWorkspacePeriods,parseSavedSource} from '@/lib/business-dataset-compare';
import type {LocalDataset} from '@/lib/business-data-workbench';
import ReportSchedulesPanel from './ReportSchedulesPanel';

type Team={id:string;name:string;canWrite:boolean};
type Usage={bytes:number;count:number;maxBytes:number;maxCount:number;maxFileBytes:number};
type Dates={start:string;end:string};
type Props={localDatasets:LocalDataset[];fictional:boolean;sourceOrg:string;onSelectWorkspace:(id:string)=>void;onOpen:(datasets:LocalDataset[],orgId:string,dates?:Dates)=>void};
const emptyProfile:DatasetProfile={industry:'',natureOfWork:'',currency:'INR'};
const btn='inline-flex items-center justify-center rounded-xl border border-border-subtle bg-surface px-3 py-2.5 text-sm font-semibold hover:bg-surface-muted disabled:opacity-50';
const main='inline-flex items-center justify-center rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50';
const field='w-full min-w-0 rounded-xl border border-border-subtle bg-surface p-2.5 text-sm text-content-primary';
const today=()=>new Date().toISOString().slice(0,10);
const initialDates=()=>({start:today().slice(0,7)+'-01',end:today()});
const mb=(bytes:number)=>(bytes/1_000_000).toFixed(2)+' MB';
const msg=(e:unknown)=>e instanceof Error?e.message:'Request failed.';
async function requestJSON(url:string,init?:RequestInit){
 const res=await fetch(url,{...init,cache:'no-store'});
 if(res.status===401)throw Error('Sign in to your company workspace.');
 const data=await res.json();
 if(!res.ok)throw Error(data.error??'Request failed.');
 return data;
}
async function entryBytes(org:string,entry:SavedDataset){
 const res=await fetch('/api/business-solutions/datasets?org='+encodeURIComponent(org)+'&id='+encodeURIComponent(entry.id),{cache:'no-store'});
 if(!res.ok){let error='Unable to retrieve private dataset.';try{error=(await res.json()).error??error;}catch{}throw Error(error);}
 return await res.arrayBuffer();
}
async function readEntry(org:string,entry:SavedDataset){return parseSavedSource(entry.fileName,await entryBytes(org,entry));}
function toggle(ids:string[],id:string){return ids.includes(id)?ids.filter(x=>x!==id):[...ids,id];}

export default function DatasetLibrary({localDatasets,fictional,sourceOrg,onSelectWorkspace,onOpen}:Props){
 const [opened,setOpened]=useState(false),[busy,setBusy]=useState(false),[signedOut,setSignedOut]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const [org,setOrg]=useState(''),[teams,setTeams]=useState<Team[]>([]),[teamName,setTeamName]=useState(''),[configured,setConfigured]=useState(false);
 const [profile,setProfile]=useState<DatasetProfile>(emptyProfile),[entries,setEntries]=useState<SavedDataset[]>([]),[usage,setUsage]=useState<Usage|null>(null),[canWrite,setCanWrite]=useState(false);
 const [file,setFile]=useState<File|null>(null),[local,setLocal]=useState(''),[label,setLabel]=useState(''),[start,setStart]=useState(''),[end,setEnd]=useState(''),[versionOf,setVersionOf]=useState(''),[consent,setConsent]=useState(false);
 const [query,setQuery]=useState(''),[archived,setArchived]=useState(false),[openIds,setOpenIds]=useState<string[]>([]),[aIds,setAIds]=useState<string[]>([]),[bIds,setBIds]=useState<string[]>([]);
 const [aDates,setADates]=useState<Dates>(initialDates),[bDates,setBDates]=useState<Dates>(initialDates),[comparison,setComparison]=useState<ReturnType<typeof compareWorkspacePeriods>|null>(null);
 const [pendingDelete,setPendingDelete]=useState(''),[deleteWord,setDeleteWord]=useState('');
 const sequence=useRef(0),fileRef=useRef<HTMLInputElement>(null),preparedChoice=useRef<LocalDataset|null>(null);
 const currentTeam=teams.find(t=>t.id===org);
 function resetSelections(){
  setFile(null);setLocal('');preparedChoice.current=null;if(fileRef.current)fileRef.current.value='';setLabel('');setStart('');setEnd('');setVersionOf('');setConsent(false);setQuery('');setArchived(false);
  setOpenIds([]);setAIds([]);setBIds([]);setADates(initialDates());setBDates(initialDates());setComparison(null);setPendingDelete('');setDeleteWord('');
 }
 async function load(nextOrg:string,reset=false){
  const seq=++sequence.current;setBusy(true);setError('');setMessage('');
  if(reset){setEntries([]);setProfile(emptyProfile);setUsage(null);setCanWrite(false);resetSelections();}
  try{
   const res=await fetch('/api/business-solutions/datasets'+(nextOrg?'?org='+encodeURIComponent(nextOrg):''),{cache:'no-store'});
   if(seq!==sequence.current)return;
   if(res.status===401){setSignedOut(true);setEntries([]);setTeams([]);setProfile(emptyProfile);setUsage(null);setCanWrite(false);return;}
   const data=await res.json();if(!res.ok)throw Error(data.error??'Unable to load dataset library.');
   if(seq!==sequence.current)return;
   setSignedOut(false);setTeams(data.workspaces??[]);setConfigured(data.configured===true);setProfile(data.profile??emptyProfile);setEntries(data.entries??[]);setUsage(data.usage??null);setCanWrite(data.canWrite===true);
   const available=new Set<string>((data.entries??[]).filter((x:SavedDataset)=>!x.archivedAt).map((x:SavedDataset)=>x.id));
   setOpenIds(ids=>ids.filter(x=>available.has(x)));setAIds(ids=>ids.filter(x=>available.has(x)));setBIds(ids=>ids.filter(x=>available.has(x)));
  }catch(e){if(seq===sequence.current){setError(msg(e));setEntries([]);setCanWrite(false);setUsage(null);setProfile(emptyProfile);}}
  finally{if(seq===sequence.current)setBusy(false);}
 }
 async function selectWorkspace(id:string){
  setOrg(id);onSelectWorkspace(id);await load(id,true);
 }
 async function createTeam(){
  setBusy(true);setError('');try{
   const data=await requestJSON('/api/business-solutions/workspaces',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:teamName})});
   setTeamName('');await selectWorkspace(data.workspace.id);setMessage('Private company workspace created.');
  }catch(e){setError(msg(e));setBusy(false);}
 }
 async function updateProfile(){
  setBusy(true);setError('');setMessage('');
  try{await requestJSON('/api/business-solutions/datasets',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'profile',orgId:org,...profile})});setMessage('Company profile saved privately. No AI training enabled.');}
  catch(e){setError(msg(e));}finally{setBusy(false);}
 }
 async function saveFile(){
  if(!canWrite||!org||!configured||!consent||!label.trim()||(!file&&!local))return;
  if(local&&(fictional||(sourceOrg&&sourceOrg!==org))){setError('Open the correct company workspace or select an original file.');return;}
  setBusy(true);setMessage('');setError('');
  try{
   const index=local===''?-1:Number(local),prepared=index>=0?localDatasets[index]:undefined;
   if(!file&&!prepared)throw Error('Choose a file or prepared source.');
   if(!file&&prepared!==preparedChoice.current)throw Error('The local source changed. Reselect it and authorize saving its current contents.');
   const name=file?file.name:((prepared!.name.replace(/[\/\\\x00-\x1f]/g,'_').replace(/^\.+/,'').slice(0,150)||'dataset').replace(/\.(csv|xlsx|tsv|json)$/i,'')+'.csv');
   const buffer=file?await file.arrayBuffer():new TextEncoder().encode(prepared!.csv).buffer;
   // Validate via the same bounded local parser before sending the original bytes.
   await parseSavedSource(name,buffer);
   const content=binaryToBase64(buffer);
   const data=await requestJSON('/api/business-solutions/datasets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orgId:org,label,fileName:name,periodStart:start||null,periodEnd:end||null,versionOf:versionOf||null,consent:DATASET_CONSENT_VERSION,content})});
   setFile(null);setLocal('');preparedChoice.current=null;setLabel('');setStart('');setEnd('');setVersionOf('');setConsent(false);if(fileRef.current)fileRef.current.value='';
   await load(org);setMessage('Saved '+data.entry.fileName+' privately as version '+data.entry.version+'. You can restore it on another device.');
  }catch(e){setError(msg(e));}finally{setBusy(false);}
 }
 async function changeEntry(id:string,action:'archive'|'restore'|'delete'){
  setBusy(true);setError('');setMessage('');setComparison(null);
  try{
   await requestJSON('/api/business-solutions/datasets',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({orgId:org,id,action,...(action==='delete'?{confirmation:deleteWord}:{})})});
   setPendingDelete('');setDeleteWord('');await load(org);setMessage(action==='delete'?'Deleted the encrypted file and its metadata from active storage. Report summaries are separate.':action==='archive'?'Archived; it can be restored later. Archived copies still use storage.':'Restored to your active source library.');
  }catch(e){setError(msg(e));}finally{setBusy(false);}
 }
 async function downloadSource(entry:SavedDataset){
  setBusy(true);setError('');setMessage('');
  try{
   const bytes=await entryBytes(org,entry);
   const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'})),link=document.createElement('a');
   link.href=url;link.download=entry.fileName;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   setMessage('Download started for '+entry.fileName+'. Source-file portability is separate from premium report exports.');
  }catch(e){setError(msg(e));}finally{setBusy(false);}
 }
 async function restoreSources(ids:string[]){
  if(!ids.length||!org)return;
  setBusy(true);setError('');setMessage('');
  try{
   const chosen=ids.map(id=>entries.find(x=>x.id===id&&!x.archivedAt)).filter((x):x is SavedDataset=>!!x);
   if(chosen.length!==ids.length||chosen.length>12)throw Error('Select up to twelve active files.');
   const sources:LocalDataset[]=[];
   for(const entry of chosen){sources.push(...await readEntry(org,entry));if(sources.length>12)throw Error('Maximum 12 worksheets in the local workbench. Choose fewer saved files.');}
   const first=chosen[0],match=first.periodStart&&first.periodEnd&&chosen.every(x=>x.periodStart===first.periodStart&&x.periodEnd===first.periodEnd);
   onOpen(sources,org,match?{start:first.periodStart!,end:first.periodEnd!}:undefined);
   setMessage(sources.length+' saved source(s) opened below; check dates and mappings, then calculate reports.');
  }catch(e){setError(msg(e));}finally{setBusy(false);}
 }
 function markPeriod(id:string,which:'a'|'b'){
  const current=which==='a'?aIds:bIds,set=which==='a'?setAIds:setBIds,setDates=which==='a'?setADates:setBDates;
  if(!current.length){const entry=entries.find(x=>x.id===id);if(entry?.periodStart&&entry.periodEnd)setDates({start:entry.periodStart,end:entry.periodEnd});}
  set(toggle(current,id));setComparison(null);
 }
 async function compare(){
  setBusy(true);setError('');setMessage('');setComparison(null);
  try{
   if(!aIds.length||!bIds.length||aIds.length>12||bIds.length>12)throw Error('Choose 1–12 active files for each period.');
   const sources=async(ids:string[])=>{const out:LocalDataset[]=[];for(const id of ids){const entry=entries.find(x=>x.id===id&&!x.archivedAt);if(!entry)throw Error('A selected dataset is no longer active. Reload the library.');out.push(...await readEntry(org,entry));if(out.length>12)throw Error('Select fewer files. Each period supports up to 12 worksheets.');}return out;};
   // Keep files local after authenticated retrieval; financial calculations do not go to an AI or an external API.
   const a=await sources(aIds),b=await sources(bIds);
   setComparison(compareWorkspacePeriods(a,b,aDates.start,aDates.end,bDates.start,bDates.end));
  }catch(e){setError(msg(e));}finally{setBusy(false);}
 }
 const filtered=entries.filter(row=>(archived?!!row.archivedAt:!row.archivedAt)&&(!query.trim()||[row.label,row.fileName,row.periodStart,row.periodEnd,String(row.version)].join(' ').toLowerCase().includes(query.trim().toLowerCase())));
 return <section className="rounded-3xl border border-border-subtle bg-surface p-5 sm:p-6" id="private-dataset-library" aria-label="Private dataset workspace">
  <p className="text-xs font-semibold uppercase tracking-wide text-brand">Cross-device library</p><h2 className="mt-1 text-2xl font-bold">Private company datasets</h2>
  <p className="mt-2 max-w-3xl text-sm text-content-secondary">Opt in to save original CSV, XLSX, TSV or flat JSON files in a company workspace, reopen them on any signed-in device, and compare supplied financial periods. Workspace members can read saved files; owners and admins control uploads, versions, archive and deletion. No data is sent to AI providers by this feature.</p>
  {!opened?<button type="button" className={main+' mt-4'} onClick={()=>{setOpened(true);void load('');}}>Open private dataset library</button>:<div className="mt-4 space-y-5">
   {signedOut?<p className="text-sm">Sign in to create or access a private company workspace. <Link href="/auth/signin?callbackUrl=%2Fbusiness-solutions%2Fdata-workbench" className="font-semibold text-brand underline">Sign in</Link></p>:<>
    <div className="grid gap-3 sm:grid-cols-2"><label className="block min-w-0 text-xs font-semibold">Company workspace<select aria-label="Company workspace" className={field+' mt-1'} disabled={busy} value={org} onChange={e=>void selectWorkspace(e.target.value)}><option value="">Choose a company</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name}{t.canWrite?'':' (read-only)'}</option>)}</select></label>
     <label className="block min-w-0 text-xs font-semibold">Create company workspace<div className="mt-1 flex gap-2"><input maxLength={80} className={field} value={teamName} placeholder="Company name" onChange={e=>setTeamName(e.target.value)}/><button type="button" className={btn} disabled={busy||teamName.trim().length<2} onClick={()=>void createTeam()}>Create</button></div></label></div>
    {org&&currentTeam&&<>
     <div className="rounded-xl bg-surface-muted p-4"><h3 className="font-bold">Company profile · {currentTeam.name}</h3><p className="mt-1 text-xs text-content-muted">Optional information to contextualize your reporting. Do not include bank passwords, credentials or sensitive personal details. Currency is descriptive; reports follow their individual source rules.</p><div className="mt-3 grid gap-3 sm:grid-cols-2">
      <label className="text-xs font-semibold">Industry<input className={field+' mt-1'} value={profile.industry} maxLength={100} disabled={!canWrite||busy} onChange={e=>setProfile(p=>({...p,industry:e.target.value}))}/></label>
      <label className="text-xs font-semibold">Reporting currency<select className={field+' mt-1'} value={profile.currency} disabled={!canWrite||busy} onChange={e=>setProfile(p=>({...p,currency:e.target.value}))}>{['INR','USD','EUR','GBP','AED','SGD','OTHER'].map(c=><option key={c}>{c}</option>)}</select></label>
      <label className="text-xs font-semibold sm:col-span-2">Nature of business<textarea className={field+' mt-1'} rows={3} maxLength={1000} value={profile.natureOfWork} disabled={!canWrite||busy} onChange={e=>setProfile(p=>({...p,natureOfWork:e.target.value}))} placeholder="Products, business model and primary operating activities"/></label>
     </div>{canWrite&&<button type="button" className={btn+' mt-3'} disabled={busy} onClick={()=>void updateProfile()}>Save company profile</button>}</div>
     {!configured&&<p className="rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100" role="status">Private file storage is not configured yet. You can still analyze files locally and save aggregate report summaries.</p>}
     {usage&&<div className="rounded-xl border border-border-subtle p-4"><p className="font-semibold">Workspace storage</p><p className="mt-1 text-sm text-content-secondary">{mb(usage.bytes)} of {mb(usage.maxBytes)} · {usage.count} of {usage.maxCount} files (active and archived) · {mb(usage.maxFileBytes)} per file</p><progress className="mt-2 w-full h-3" aria-label="Workspace storage used" max={usage.maxBytes} value={usage.bytes}/><p className="mt-1 text-xs text-content-muted">Shared service capacity is also capped to protect free-tier storage. The library safely refuses uploads when full.</p></div>}
     {canWrite&&configured&&<div className="rounded-xl border border-border-subtle p-4"><h3 className="font-bold">Save a file or current prepared source</h3><p className="mt-1 text-xs text-content-muted">Original workbook saves preserve the original bytes. A prepared source saves the selected local CSV representation, not the original XLSX. Nothing is stored until you click Save.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="block min-w-0 text-xs font-semibold">Original CSV, XLSX, TSV or JSON<input aria-label="Original CSV, XLSX, TSV or JSON" ref={fileRef} type="file" accept=".csv,.xlsx,.tsv,.json" className={field+' mt-1'} disabled={busy} onChange={e=>{const f=e.target.files?.[0]??null;setFile(f);setLocal('');preparedChoice.current=null;setLabel(f?.name.replace(/\.(csv|xlsx|tsv|json)$/i,'').slice(0,80)??'');setConsent(false);}}/></label><label className="text-xs font-semibold">Or current prepared source<select aria-label="Current prepared source" className={field+' mt-1'} value={local} disabled={busy||fictional||!!(sourceOrg&&sourceOrg!==org)} onChange={e=>{setLocal(e.target.value);preparedChoice.current=e.target.value?localDatasets[Number(e.target.value)]??null:null;setFile(null);if(fileRef.current)fileRef.current.value='';setLabel(e.target.value?localDatasets[Number(e.target.value)]?.name.slice(0,80)??'':'');setConsent(false);}}><option value="">Choose prepared CSV</option>{!fictional&&localDatasets.map((d,i)=><option key={i} value={String(i)}>{d.name}</option>)}</select></label>
      <label className="text-xs font-semibold">Dataset label<input aria-label="Dataset label" className={field+' mt-1'} maxLength={80} value={label} onChange={e=>setLabel(e.target.value)}/></label><label className="text-xs font-semibold">Version of an existing dataset (optional)<select aria-label="Version of an existing dataset (optional)" className={field+' mt-1'} value={versionOf} onChange={e=>setVersionOf(e.target.value)}><option value="">New dataset</option>{entries.map(x=><option value={x.id} key={x.id}>{x.label} · v{x.version}{x.archivedAt?' (archived)':''}</option>)}</select></label>
      <label className="text-xs font-semibold">Coverage starts (optional)<input aria-label="Coverage starts (optional)" type="date" className={field+' mt-1'} value={start} onChange={e=>setStart(e.target.value)}/></label><label className="text-xs font-semibold">Coverage ends (optional)<input aria-label="Coverage ends (optional)" type="date" className={field+' mt-1'} value={end} onChange={e=>setEnd(e.target.value)}/></label></div>
      <label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>I authorize storing this file in <strong>{currentTeam.name}</strong>. Authorized company workspace members may retrieve it. I own this data or have the content owner's explicit permission to store this copy and share it with these workspace members for business analysis. It will not be used for advertising, sale, lending decisions or AI training. Archived files remain saved; deletion removes the active encrypted file and metadata, subject to infrastructure backup retention.</span></label>
      <button type="button" className={main+' mt-3'} disabled={busy||!consent||!label.trim()||(!file&&!local)||!!(file&&file.size>DATASET_FILE_LIMIT)||!!(start!==''&&end===''||start===''&&end!==''||start&&end&&start>end)} onClick={()=>void saveFile()}>Save private dataset</button>
     </div>}
     <div className="rounded-xl border border-border-subtle p-4"><h3 className="font-bold">Dataset history and versions</h3><div className="mt-3 flex flex-col gap-2 sm:flex-row"><input type="search" className={field} placeholder="Filter label, filename, date or version" aria-label="Filter saved datasets" value={query} onChange={e=>setQuery(e.target.value)}/><button type="button" className={btn} onClick={()=>setArchived(x=>!x)}>{archived?'Show active':'Show archived'}</button><button type="button" className={btn} disabled={busy} onClick={()=>void load(org)}>Refresh</button></div>
      {!filtered.length&&<p className="mt-3 text-sm text-content-muted">{archived?'No matching archived files.':'No matching active files. Save a source to build history.'}</p>}
      <div className="mt-3 space-y-2">{filtered.map(row=><article key={row.id} className="rounded-xl bg-surface-muted p-3"><div className="flex flex-wrap justify-between gap-2"><div className="min-w-0"><p className="font-semibold break-words">{row.label} · v{row.version}</p><p className="text-xs text-content-muted break-all">{row.fileName} · {mb(row.byteCount)} · saved {new Date(row.createdAt).toLocaleDateString()}</p><p className="text-xs text-content-muted">{row.periodStart&&row.periodEnd?row.periodStart+' → '+row.periodEnd:'Coverage not specified'}</p></div><div className="flex flex-wrap items-start gap-2">{!row.archivedAt&&<button className={btn} type="button" disabled={busy||!configured} onClick={()=>void restoreSources([row.id])}>Open</button>}{!row.archivedAt&&<button className={btn} type="button" disabled={busy||!configured} onClick={()=>void downloadSource(row)}>Download source file</button>}{canWrite&&<><button type="button" className={btn} disabled={busy} onClick={()=>void changeEntry(row.id,row.archivedAt?'restore':'archive')}>{row.archivedAt?'Restore':'Archive'}</button><button type="button" className={btn} disabled={busy} onClick={()=>{setPendingDelete(row.id);setDeleteWord('')}}>Delete</button></>}</div></div>
       {!row.archivedAt&&<div className="mt-3 flex flex-wrap gap-4 text-xs"><label className="flex gap-1.5 items-center"><input type="checkbox" disabled={busy||!configured} checked={openIds.includes(row.id)} onChange={()=>setOpenIds(ids=>toggle(ids,row.id))}/>Open selection</label><label className="flex gap-1.5 items-center"><input type="checkbox" disabled={busy||!configured} checked={aIds.includes(row.id)} onChange={()=>markPeriod(row.id,'a')}/>Period A</label><label className="flex gap-1.5 items-center"><input type="checkbox" disabled={busy||!configured} checked={bIds.includes(row.id)} onChange={()=>markPeriod(row.id,'b')}/>Period B</label></div>}
       {pendingDelete===row.id&&<div className="mt-3 rounded-xl border border-red-500/40 p-3"><p className="text-sm font-semibold">Permanently delete this version from active storage?</p><p className="text-xs text-content-secondary mt-1">It cannot be reopened. Existing separately saved aggregate summaries and other versions are not deleted. Backup retention may delay physical erasure. Use Archive instead if you may need it again.</p><label className="block mt-2 text-xs font-semibold">Type DELETE<input className={field+' mt-1'} value={deleteWord} onChange={e=>setDeleteWord(e.target.value)}/></label><div className="mt-2 flex gap-2"><button className={btn+' border-red-500/40'} type="button" disabled={busy||deleteWord!=='DELETE'} onClick={()=>void changeEntry(row.id,'delete')}>Permanently delete dataset</button><button type="button" className={btn} disabled={busy} onClick={()=>{setPendingDelete('');setDeleteWord('')}}>Cancel</button></div></div>}</article>)}</div>
      {openIds.length>0&&<button className={main+' mt-3'} type="button" disabled={busy||!configured||openIds.length>12} onClick={()=>void restoreSources(openIds)}>Open {openIds.length} selected files in Workbench</button>}<p className="text-xs text-content-muted mt-2">Opening saved files replaces the temporary local source library. Saved files themselves are unchanged. Archived files must be restored before opening. A file already opened in a browser remains temporary there until you clear that local workspace. Download saved source files without a premium report subscription.</p>
     </div>
     <div className="rounded-xl border border-border-subtle p-4"><h3 className="font-bold">Compare arbitrary periods</h3><p className="mt-1 text-xs text-content-secondary">Mark one or more active source versions as Period A and B above. Use matching source coverage, definition and currency. Cash and order reports use the selected transaction dates; other reports compare the full supplied snapshot or workbook scope, not an inferred historical balance. Periods of unequal length are not normalized.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">{([{name:'A',dates:aDates,set:setADates,count:aIds.length},{name:'B',dates:bDates,set:setBDates,count:bIds.length}]).map(x=><div key={x.name} className="rounded-xl bg-surface-muted p-3"><p className="font-semibold">Period {x.name} · {x.count} files</p><label className="block mt-2 text-xs font-semibold">Start<input type="date" className={field+' mt-1'} value={x.dates.start} onChange={e=>{x.set(d=>({...d,start:e.target.value}));setComparison(null);}}/></label><label className="block mt-2 text-xs font-semibold">End / as of<input type="date" className={field+' mt-1'} value={x.dates.end} onChange={e=>{x.set(d=>({...d,end:e.target.value}));setComparison(null);}}/></label></div>)}</div>
      <button className={main+' mt-3'} type="button" onClick={()=>void compare()} disabled={busy||!configured||!aIds.length||!bIds.length||aIds.length>12||bIds.length>12}>Calculate period comparison</button>
      {comparison&&<div className="mt-4 space-y-3">{comparison.errors.map((e,i)=><p className="text-xs text-content-secondary" key={i}>{e}</p>)}{!comparison.reports.length&&<p className="text-sm">No comparable compatible reports were produced. Open each set in Workbench, map its columns and save aggregate report summaries if needed.</p>}{comparison.reports.map(report=><article className="rounded-xl bg-surface-muted p-3" key={report.id}><h4 className="font-semibold">{report.title}</h4><div className="overflow-x-auto mt-2"><table className="w-full min-w-[390px] text-xs"><thead><tr>{['Metric','Period A','Period B','B − A'].map(label=><th scope="col" className="text-left p-2" key={label}>{label}</th>)}</tr></thead><tbody>{report.rows.map(row=><tr className="border-t border-border-subtle" key={row.metric}><td className="p-2">{row.metric}</td><td className="p-2">{row.before}</td><td className="p-2">{row.after}</td><td className="p-2">{row.difference?row.difference.change.toLocaleString('en-IN')+' '+(row.difference.unit==='number'?'':row.difference.unit):'N/A'}</td></tr>)}</tbody></table></div></article>)}</div>}
     </div>
    </>}
   </>}
   {!signedOut&&org&&configured&&canWrite&&<ReportSchedulesPanel key={org} orgId={org} entries={entries}/>}
   {busy&&<p role="status" className="text-sm text-content-muted">Working with your private workspace…</p>}{message&&<p role="status" className="font-semibold text-brand text-sm">{message}</p>}{error&&<p role="alert" className="text-sm text-red-800 dark:text-red-200">{error}</p>}
  </div>}
 </section>;
}
