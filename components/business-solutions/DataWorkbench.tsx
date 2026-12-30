'use client';
import {useMemo,useState,useRef,useSyncExternalStore} from 'react';
import Link from 'next/link';
import {ArrowRight, ArrowDownToLine, FileSpreadsheet, LockKeyhole, CheckCircle2} from 'lucide-react';
import ExportButton from './ExportButton';
import ForecastPanel from './ForecastPanel';
import ReportHistory from './ReportHistory';
import SourceMapper from './SourceMapper';
import SourceQualityPanel from './SourceQualityPanel';
import IncrementalAppendPanel from './IncrementalAppendPanel';
import SourceJoinPanel from './SourceJoinPanel';
import SourceFilterPanel from './SourceFilterPanel';
import ShopifyExportPanel from './ShopifyExportPanel';
import AccountingOpenPrepPanel from './AccountingOpenPrepPanel';
import CalculatedFieldPanel from './CalculatedFieldPanel';
import ManagementScorecard from './ManagementScorecard';
import ReportExplorer from './ReportExplorer';
import ReportEvidencePanel from './ReportEvidencePanel';
import CustomerLtvScenario from './CustomerLtvScenario';
import InventoryDemandScenario from './InventoryDemandScenario';
import CustomDashboardBuilder from './CustomDashboardBuilder';
import ReportPackBuilder from './ReportPackBuilder';
import WorkflowGuide from './WorkflowGuide';
import ConnectorPanel from './ConnectorPanel';
import {mergeConnectedSource} from '@/lib/business-source-refresh';
import DatasetLibrary from './DatasetLibrary';
import {calculateConnected,identifyDataset,SCHEMAS,reportCSV,type LocalDataset,type DatasetSchema,type WorkbookResult} from '@/lib/business-data-workbench';
import {readBusinessXlsx} from '@/lib/business-xlsx';
import {tabularToCSV} from '@/lib/business-tabular-formats';
import {MAX_FILE_BYTES,DEMO_INVOICES,DEMO_EXPENSES,DEMO_ECOM,EXPENSE_HEADERS} from '@/lib/business-intelligence';
import {DEMO_BUDGET,DEMO_PAYABLES,DEMO_INVENTORY,DEMO_CUSTOMERS} from '@/lib/business-planning';
const card='rounded-2xl bg-surface border border-border-subtle p-5 shadow-sm';
const control='w-full rounded-xl bg-surface border border-border-subtle p-3 text-sm text-content-primary focus-visible:ring-2 focus-visible:ring-teal-500';
const secondary='inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-3 text-sm font-semibold hover:bg-surface-muted';
const main='inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white hover:bg-teal-800';
const sample:LocalDataset[]=[{name:'Invoices',csv:DEMO_INVOICES},{name:'Expenses',csv:DEMO_EXPENSES},{name:'Orders',csv:DEMO_ECOM},{name:'Budget',csv:DEMO_BUDGET},{name:'Supplier bills',csv:DEMO_PAYABLES},{name:'Inventory',csv:DEMO_INVENTORY},{name:'Customer orders',csv:DEMO_CUSTOMERS},{name:'Statements',csv:'period,account,section,amount\n2026-12,Sales,revenue,220000\n2026-12,Direct,cogs,90000\n2026-12,Rent,operating_expense,39000\n2026-12,Other,other_income,0\n2026-12,Interest,interest,3000\n2026-12,Tax,tax,10000\n2026-12,Assets,assets,480000\n2026-12,Liabilities,liabilities,180000\n2026-12,Equity,equity,300000'}];
const dateNow=()=>new Date().toISOString().slice(0,10);
const demoStart='2026-12-01',demoAsOf='2026-12-29';
function download(name:string,content:string){const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function compatible(datasets:LocalDataset[]){return datasets.map((d,i)=>{try{return {i,name:d.name,...identifyDataset(d.csv),error:''}}catch(e){return {i,name:d.name,columns:[],rows:0,compatibility:[],error:e instanceof Error?e.message:'Invalid data'}}});}
function selectAutomatic(data:ReturnType<typeof compatible>){const chosen:Partial<Record<DatasetSchema,number>>={};for(const schema of SCHEMAS){const match=data.find(d=>d.compatibility.some(c=>c.id===schema.id&&!c.missing.length));if(match)chosen[schema.id]=match.i;}return chosen;}
function buildInput(data:LocalDataset[],chosen:Partial<Record<DatasetSchema,number>>){const input:Partial<Record<DatasetSchema,string>>={};for(const s of SCHEMAS){const i=chosen[s.id];if(i!==undefined&&data[i])input[s.id]=data[i].csv;}return input;}

/** Calculate the demo with exactly the same validation, mappings and reports as imported files. */
function demoSnapshot(){
  const selected=selectAutomatic(compatible(sample));
  const result=calculateConnected(buildInput(sample,selected),demoStart,demoAsOf);
  return {selected,...result};
}

function ResultsTable({columns,rows,title}:{columns:string[];rows:(string|number)[][];title:string}){
  const [query,setQuery]=useState(''),[page,setPage]=useState(0),[sort,setSort]=useState<{column:number;descending:boolean}|null>(null);
  const filtered=useMemo(()=>{const q=query.trim().toLowerCase();const matches=q?rows.filter(row=>row.some(value=>String(value).toLowerCase().includes(q))):rows.slice();if(sort)matches.sort((a,b)=>{const x=a[sort.column],y=b[sort.column];const diff=typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),undefined,{numeric:true});return sort.descending?-diff:diff});return matches},[query,rows,sort]);
  const pages=Math.max(1,Math.ceil(filtered.length/25)),current=Math.min(page,pages-1);
  return <div className="mt-3 min-w-0"><div className="flex flex-wrap items-end gap-2 justify-between"><label className="text-xs font-semibold text-content-secondary">Filter {title}<input type="search" className={control+' mt-1'} value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}} placeholder="Search rows…"/></label><p className="text-xs text-content-muted" role="status">{filtered.length.toLocaleString('en-IN')} of {rows.length.toLocaleString('en-IN')} rows</p></div><div className="mt-3 overflow-x-auto ui-scroll-region" tabIndex={0} role="region" aria-label={title+' table'}><table className="w-full min-w-[560px] text-sm"><thead><tr>{columns.map((x,i)=><th scope="col" key={x} aria-sort={sort?.column===i?(sort.descending?'descending':'ascending'):'none'} className="bg-surface-muted p-3 text-left"><button className="font-semibold text-left" onClick={()=>{setSort(prev=>({column:i,descending:prev?.column===i?!prev.descending:false}));setPage(0)}}>{x} {sort?.column===i?(sort.descending?'↓':'↑'):'↕'}</button></th>)}</tr></thead><tbody>{filtered.slice(current*25,(current+1)*25).map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j} className="p-3 border-t border-border-subtle">{typeof v==='number'?v.toLocaleString('en-IN',{maximumFractionDigits:2}):v}</td>)}</tr>)}</tbody></table></div>{!filtered.length&&<p className="p-3 text-sm text-content-muted">No matching records.</p>}{pages>1&&<div className="flex items-center justify-between gap-2 mt-3"><button className={secondary+' disabled:opacity-50'} disabled={current===0} onClick={()=>setPage(current-1)}>Previous</button><span className="text-xs text-content-muted">Page {current+1} of {pages}</span><button className={secondary+' disabled:opacity-50'} disabled={current===pages-1} onClick={()=>setPage(current+1)}>Next</button></div>}</div>
}
const subscribeReady=()=>()=>{};const clientReady=()=>true;const serverReady=()=>false;
export default function DataWorkbench({initialDemo=false}:{initialDemo?:boolean}){
  const hydrated=useSyncExternalStore(subscribeReady,clientReady,serverReady);
  const [initial]=useState(()=>initialDemo?demoSnapshot():null);
  const [datasets,setDatasets]=useState<LocalDataset[]>(initialDemo?sample:[]),
    [selected,setSelected]=useState<Partial<Record<DatasetSchema,number>>>(initial?.selected??{}),
    [start,setStart]=useState(()=>initialDemo?demoStart:dateNow().slice(0,7)+'-01'),
    [asOf,setAsOf]=useState(()=>initialDemo?demoAsOf:dateNow()),
    [report,setReport]=useState<WorkbookResult[]>(initial?.reports??[]),
    [errors,setErrors]=useState<string[]>(initial?.errors??[]),
    [message,setMessage]=useState(initialDemo?'Fictional workbook loaded. Reports calculated from the sample data.':''),
    [demo,setDemo]=useState(initialDemo),[busy,setBusy]=useState(false),[mapIndex,setMapIndex]=useState(0),[showAllRoles,setShowAllRoles]=useState(false),[sourceOrg,setSourceOrg]=useState('');
  const xeroDemo=datasets.some(d=>d.source?.kind==='xero'),shopifyDemo=datasets.some(d=>d.source?.kind==='shopify'),connectorDemo=xeroDemo||shopifyDemo;const fictional=demo||connectorDemo;
  const sourceRevisionRef=useRef(0);const [sourceRevision,setSourceRevision]=useState(0);
  function markSourceChange(){sourceRevisionRef.current++;setSourceRevision(sourceRevisionRef.current);}
  const infos=useMemo(()=>compatible(datasets),[datasets]);
  const ready=Object.keys(selected).length;
  function loadDatasets(data:LocalDataset[],fictional=false){markSourceChange();setDatasets(data);setSelected(selectAutomatic(compatible(data)));setDemo(fictional);setReport([]);setErrors([]);setMapIndex(0);}
  function chooseSample(){
    const result=demoSnapshot();
    markSourceChange();setSourceOrg('');setDatasets(sample);setSelected(result.selected);setDemo(true);setMapIndex(0);
    setStart(demoStart);setAsOf(demoAsOf);setReport(result.reports);setErrors(result.errors);
    setMessage('Fictional workbook loaded. '+result.reports.length+' report(s) calculated from the sample data.');
  }
  function clearLocal(){
    setSourceOrg('');loadDatasets([]);
    const now=dateNow();setStart(now.slice(0,7)+'-01');setAsOf(now);
    setMessage('Local source library cleared. Saved files are unchanged.');
  }
  async function addFiles(files:FileList|null){if(!files?.length)return;if(connectorDemo){setErrors(['Clear fictional connector demo sources before importing actual files.']);return;}setBusy(true);setErrors([]);try{const next:LocalDataset[]=[];let formulas=0;for(const file of Array.from(files)){if(file.size>MAX_FILE_BYTES)throw Error(file.name+' exceeds 2 MB.');if(file.name.toLowerCase().endsWith('.xlsx')){const x=await readBusinessXlsx(await file.arrayBuffer());formulas+=x.cachedFormulaCount;next.push(...x.datasets.map(d=>({name:file.name+' · '+d.name,csv:d.csv,source:{kind:'xlsx' as const,importedAt:new Date().toISOString()}})));}else if(file.name.toLowerCase().endsWith('.csv'))next.push({name:file.name,csv:await file.text(),source:{kind:'csv',importedAt:new Date().toISOString()}});else if(/\.(tsv|json)$/i.test(file.name)){const kind=/\.tsv$/i.test(file.name)?'tsv':'json';const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());next.push({name:file.name,csv:tabularToCSV(text,kind),source:{kind,importedAt:new Date().toISOString()}});}else throw Error('Use CSV, XLSX, TSV or flat JSON. Legacy .xls and macro workbooks are not supported.');}
    if(sourceRevisionRef.current!==sourceRevision)throw Error('Workspace changed while reading files. Retry in the active workspace.');const merged=[...(demo?[]:datasets),...next];if(merged.length>12)throw Error('Maximum 12 datasets in one local workspace.');loadDatasets(merged);setMessage(next.length+' dataset(s) loaded. Ready means required columns are present; validate to calculate.'+(formulas?' '+formulas+' formula cells use saved cached values; recalculate in Excel if stale.':''));if(demo){const now=dateNow();setStart(now.slice(0,7)+'-01');setAsOf(now);}
    }catch(e){setErrors([e instanceof Error?e.message:'Import failed.']);}finally{setBusy(false);}}
  function assign(schema:DatasetSchema,index:string){setSelected(prev=>{const next={...prev};if(index==='')delete next[schema];else next[schema]=Number(index);return next});setReport([]);}
  function mapDataset(csv:string){const next=datasets.map((item,i)=>i===mapIndex?{...item,csv}:item);loadDatasets(next,demo);setMapIndex(mapIndex);setMessage('Column mappings applied locally; original file unchanged.');}
  function run(){const r=calculateConnected(buildInput(datasets,selected),start,asOf);setErrors(r.errors);setReport(r.reports);setMessage(r.reports.length+' report(s) calculated from selected local datasets.');}
  return <div className="space-y-5" data-workbench-ready={hydrated?"true":"false"}>
    <nav aria-label="Report workflow" className="grid gap-2 sm:grid-cols-3">
      {[{step:'01',title:'Choose data',href:'#source-library',available:true},{step:'02',title:'Map and validate',href:'#data-mapping',available:datasets.length>0},{step:'03',title:'Review reports',href:'#report-results',available:report.length>0}].map(item=>(
        <div key={item.step} className="rounded-xl border border-border-subtle bg-surface p-3 sm:p-4">
          <span className="mr-2 inline-flex rounded-lg bg-brand-muted px-2 py-1 text-xs font-semibold text-brand">{item.step}</span>
          {item.available?<a href={item.href} className="text-sm font-semibold text-content-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-500">{item.title}</a>:<span className="text-sm font-semibold text-content-secondary">{item.title}</span>}
        </div>
      ))}
    </nav>
    {connectorDemo&&<div className="rounded-2xl border border-brand/30 bg-brand-muted p-4"><p className="font-bold">{xeroDemo?'Xero Demo Company - fictional data only':'Shopify Test Store - fictional data only'}</p><p className="text-sm">Not actual sales or a client case. These demo datasets are temporary, are not sent to AI providers or used for AI training, and cannot be saved as company data. Clear the workspace before importing real files.</p></div>}
    {demo&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand/30 bg-brand-muted p-4">
      <div><p className="font-bold text-content-primary">Demo mode · Fictional data</p><p className="mt-1 text-sm text-content-secondary">Sample figures only, not a customer case or live data. Report dates: 1–29 December 2026.</p></div>
      {report.length>0&&<a href="#report-results" className={main}>View {report.length} calculated reports <ArrowRight size={16}/></a>}
    </div>}
    <section id="source-library" className="scroll-mt-24 rounded-3xl border border-border-subtle bg-surface p-5 sm:p-6">
      <h2 className="text-2xl font-bold">01 · Your source library</h2>
      <p className="mt-2 text-sm text-content-secondary">Start with the fictional workbook or choose your own files. We identify compatible reports automatically; calculation validates the supplied figures and highlights missing inputs.</p>
      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border border-border-subtle bg-surface-muted p-4">
          <div className="flex items-center gap-2"><FileSpreadsheet size={20} className="shrink-0 text-brand" aria-hidden="true"/><h3 className="font-semibold text-content-primary">Try the demo</h3></div>
          <p className="mt-2 text-sm text-content-secondary">Load the built-in fictional workbook and calculate reports instantly. Loading it replaces the current temporary sources.</p>
          <button type="button" className={main+' mt-4'} onClick={chooseSample}>Explore fictional workbook <ArrowRight size={16} aria-hidden="true"/></button>
        </div>
        <div className="rounded-xl border border-border-subtle bg-surface p-4">
          <h3 className="font-semibold text-content-primary">Analyze your files</h3>
          <p className="mt-2 text-sm text-content-secondary">Use CSV, XLSX, TSV or flat JSON (array of scalar-field records), up to 2 MB per file. Excel supports up to 8 visible worksheets and 5,000 rows per sheet; no macros or external workbook links.</p>
          <label className="mt-3 block text-sm font-semibold text-content-primary">Import CSV, XLSX, TSV or JSON<input className={control+' mt-2'} type="file" multiple accept=".csv,.xlsx,.tsv,.json,text/csv,text/tab-separated-values,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={busy} onChange={e=>{void addFiles(e.target.files);e.target.value='';}}/></label>
          {demo&&<p className="mt-2 text-xs text-content-secondary">Importing files replaces demo sources without saving them.</p>}
        </div>
      </div>
      <p className="mt-4 rounded-xl bg-brand-muted p-3 text-sm text-content-primary"><LockKeyhole size={16} className="inline mr-2" aria-hidden="true"/>Manually imported files and calculations stay in this browser session unless you explicitly save a private dataset below. Aggregate report summaries have a separate save control. Read-only Google Sheets and Zoho Books connectors, when enabled, relay only the selected worksheet or open-balance snapshot for import. Use anonymized customer IDs; no bank credentials.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={secondary} onClick={clearLocal}>Clear local workspace</button>
        {datasets.length>0&&<a href="#data-mapping" className={secondary}>Review {datasets.length} loaded datasets</a>}
        {report.length>0&&<a href="#report-results" className={secondary}>Jump to reports <ArrowRight size={16} aria-hidden="true"/></a>}
      </div>
      {busy&&<p role="status" className="mt-2 text-sm">Reading workbook locally…</p>}
      {message&&<p className="mt-3 text-sm font-semibold text-brand" role="status">{message}</p>}
      {demo&&<p className="mt-2 text-xs text-content-secondary">Fictional sample workbook; not a customer case or live data.</p>}
  <WorkflowGuide selected={selected} onTemplate={id=>{const schema=SCHEMAS.find(s=>s.id===id);if(schema)download(schema.id+'-template.csv',schema.columns.join(','));}}/>
  <ConnectorPanel onImport={data=>{try{if(sourceRevisionRef.current!==sourceRevision)throw Error('Workspace changed while importing. Review the active company and retry.');const pilot=data.source.kind==='xero'||data.source.kind==='shopify';if((pilot&&!demo&&datasets.some(d=>d.source?.kind!==data.source.kind))||(connectorDemo&&!pilot))throw Error('Clear the workspace before mixing real data or separate fictional connector pilots.');if(pilot)setSourceOrg('');const result=mergeConnectedSource(datasets,data,demo);loadDatasets(result.datasets);setMessage(result.refreshed?'Connected source refreshed. Existing saved versions unchanged. Review mappings and recalculate.':'Connected source loaded. Review fields and matching snapshot date before calculating.');if(demo){const now=data.asOf??dateNow();setStart(now.slice(0,7)+'-01');setAsOf(now);}else if(data.asOf&&datasets.length===0){setAsOf(data.asOf);setStart(data.asOf.slice(0,7)+'-01');}else if(result.refreshed&&data.asOf&&data.asOf!==asOf){setMessage('Connected snapshot refreshed as of '+data.asOf+'. Select a matching reporting date before calculating. Saved versions unchanged.');}return true;}catch(e){setErrors([e instanceof Error?e.message:'Connected import failed.']);return false;}}}/>
  </section>
  <DatasetLibrary localDatasets={datasets} fictional={fictional} sourceOrg={sourceOrg} onSelectWorkspace={org=>{if(sourceOrg&&org!==sourceOrg){setSourceOrg('');loadDatasets([]);setMessage('Cleared temporary company sources when switching workspaces. Saved files are unchanged.');}}} onOpen={(data,org,dates)=>{setSourceOrg(org);loadDatasets(data);if(dates){setStart(dates.start);setAsOf(dates.end);}setMessage('Private company sources restored. Review mappings and source dates before calculating.');}}/>
  {datasets.length>0&&<><section id="data-mapping" className={card+' scroll-mt-24'}><h2 className="text-xl font-bold">02 · Check and map data</h2><div className="mt-4 grid gap-3 lg:grid-cols-2">{infos.map(d=><article key={d.i} className="rounded-xl bg-surface-muted p-4"><p className="font-bold break-all"><FileSpreadsheet size={16} className="inline mr-2"/>{d.name}</p><p className="mt-2 text-xs text-content-muted">{d.error||d.rows+' data rows · '+d.columns.length+' columns'}</p>{datasets[d.i]?.source&&<p className="mt-2 text-xs text-content-secondary"><strong>Source:</strong> {datasets[d.i].source?.kind} · Imported {new Date(datasets[d.i].source!.importedAt).toLocaleString()}{datasets[d.i].source?.snapshotAsOf&&<> · Snapshot date {datasets[d.i].source?.snapshotAsOf}</>}{!!datasets[d.i].source?.refreshCount&&<> · {datasets[d.i].source?.refreshCount} manual refresh(es)</>}<br/>Import time records receipt, not independently verified source freshness.</p>}<p className="mt-2 text-xs text-content-muted break-words">{d.columns.join(', ')}</p></article>)}</div><label className="block mt-4 text-xs font-semibold">Dataset for mapping<select className={control+' mt-1'} value={mapIndex} onChange={e=>setMapIndex(Number(e.target.value))}>{infos.map(d=><option key={d.i} value={d.i}>{d.name}</option>)}</select></label>{datasets[mapIndex]&&<SourceMapper key={mapIndex} csv={datasets[mapIndex].csv} onMap={mapDataset}/>}</section>
<SourceQualityPanel datasets={datasets} selected={selected} asOf={asOf}/>
{!connectorDemo&&<><CalculatedFieldPanel key={'calc:'+sourceRevision} datasets={datasets} onAdd={derived=>{if(datasets.length>=12){setErrors(['Workspace already contains 12 datasets.']);return;}const next=[...datasets,derived];loadDatasets(next,demo);setMapIndex(next.length-1);setMessage('Calculated dataset added locally. The original source remains unchanged. Review derived values and select the new dataset if appropriate.');}}/>
<IncrementalAppendPanel key={'append:'+sourceRevision} datasets={datasets} onAdd={combined=>{if(datasets.length>=12){setErrors(['Workspace already contains 12 datasets.']);return;}const next=[...datasets,combined];loadDatasets(next,demo);setMapIndex(next.length-1);setMessage('Combined incremental dataset added locally. Existing and incoming files remain unchanged; conflicts were not overwritten.');}}/>
<SourceJoinPanel key={'join:'+sourceRevision} datasets={datasets} onAdd={joined=>{if(datasets.length>=12){setErrors(['Workspace already contains 12 datasets.']);return;}const next=[...datasets,joined];loadDatasets(next,demo);setMapIndex(next.length-1);setMessage('Joined dataset added locally. Originals are preserved. Review the derived columns and select the new dataset for calculation if appropriate.');}}/>
  <AccountingOpenPrepPanel key={'accounting-open:'+sourceRevision+':'+asOf} datasets={datasets} asOf={asOf} onAdd={prepared=>{if(datasets.length>=12){setErrors(['Workspace already contains 12 datasets.']);return;}const next=[...datasets,prepared];loadDatasets(next,demo);setMapIndex(next.length-1);setMessage('Prepared accounting open-item snapshot added locally. Original records remain unchanged. Review selected snapshot date before calculating.');}}/>
<ShopifyExportPanel key={'shopify:'+sourceRevision} datasets={datasets} onAdd={prepared=>{if(datasets.length>=12){setErrors(['Workspace already contains 12 datasets.']);return;}const next=[...datasets,prepared];loadDatasets(next,demo);setMapIndex(next.length-1);setMessage('Prepared Shopify order summary added locally; contact fields omitted and original export remains unchanged. Review source totals before calculating.');}}/>
<SourceFilterPanel key={'filter:'+sourceRevision} datasets={datasets} onAdd={filtered=>{if(datasets.length>=12){setErrors(['Workspace already contains 12 datasets.']);return;}const next=[...datasets,filtered];loadDatasets(next,demo);setMapIndex(next.length-1);setMessage('Filtered dataset added locally. Original records remain unchanged; review selected data roles before calculating.');}}/></>}
<section className={card}><div className="flex flex-wrap items-center gap-3 justify-between"><h2 className="text-xl font-bold">03 · Suggested report connections</h2><span className="rounded-full bg-brand-muted px-3 py-1 text-xs font-bold text-brand">{ready} data roles matched</span></div><p className="mt-2 text-sm text-content-muted">A dataset may satisfy more than one schema. For combined cash/profit, select invoices and expenses. Missing columns are never invented. Unmatched roles are collapsed to keep your workspace focused.</p><button type="button" className={secondary+' mt-3'} onClick={()=>setShowAllRoles(x=>!x)}>{showAllRoles?'Show matching data roles only':'Show all data roles and missing columns'}</button><div className="mt-4 grid gap-3 lg:grid-cols-2">{SCHEMAS.filter(s=>showAllRoles||infos.some(d=>d.compatibility.some(x=>x.id===s.id&&!x.missing.length))).map(s=>{const matches=infos.filter(d=>d.compatibility.some(x=>x.id===s.id&&!x.missing.length));const closest=infos.flatMap(d=>d.compatibility.filter(x=>x.id===s.id).map(x=>({name:d.name,missing:x.missing}))).sort((a,b)=>a.missing.length-b.missing.length)[0];return <div key={s.id} className="rounded-xl border border-border-subtle p-4"><h3 className="font-bold">{matches.length>0&&<CheckCircle2 size={15} className="inline text-teal-600 mr-2"/>}{s.title}</h3>{matches.length?<select className={control+' mt-3'} aria-label={s.title+' dataset'} value={selected[s.id]??''} onChange={e=>assign(s.id,e.target.value)}><option value="">Not selected</option>{matches.map(d=><option key={d.i} value={d.i}>{d.name}</option>)}</select>:<p className="mt-2 text-xs text-content-muted">{closest?'Missing from closest dataset: '+closest.missing.join(', '):'Required: '+s.columns.join(', ')}</p>}</div>})}</div>
  {selected.invoice!==undefined&&selected.expense===undefined&&<button className={secondary+' mt-4'} onClick={()=>{if(datasets.length>=12){setErrors(['Workspace already contains 12 datasets.']);return;}const next=[...datasets,{name:'No supplied operating expenses (explicit zero)',csv:EXPENSE_HEADERS.join(',')}];loadDatasets(next,demo);}}>Confirm no operating expenses in supplied period</button>}
<div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Transaction period start<input type="date" className={control+' mt-1'} value={start} onChange={e=>{setStart(e.target.value);setReport([]);}}/></label><label className="text-sm font-semibold">Snapshot as of<input type="date" className={control+' mt-1'} value={asOf} onChange={e=>{setAsOf(e.target.value);setReport([]);}}/></label></div><button className={main+' mt-5'} onClick={run}>Validate & calculate connected reports <ArrowRight size={16}/></button></section></>}
  {errors.length>0&&<div role="alert" className="rounded-xl border border-red-500/30 bg-red-50 p-4 text-sm text-red-800 dark:bg-red-950 dark:text-red-100">{errors.map((e,i)=><p key={i}>{e}</p>)}</div>}
  {report.length>0&&<section id="report-results" tabIndex={-1} className="scroll-mt-24 space-y-4" aria-label="Connected business outputs">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-2xl font-bold">04 · Connected outputs</h2><p className="mt-1 text-sm text-content-secondary">{fictional?'Fictional workbook · Not real customer data':'User-supplied local datasets'} · Free viewing; official exports require Pro access.</p><p className="mt-1 text-sm text-content-secondary">{report.length} reports · Period start {start} · Snapshot {asOf}</p></div>
      <a href="#source-library" className={secondary}>Change source data</a>
    </div>
    <nav aria-label="Calculated reports" className="flex flex-wrap gap-2 rounded-xl border border-border-subtle bg-surface p-3">
      {report.map(r=><a key={r.id} href={'#report-'+r.id} className="rounded-lg bg-surface-muted px-3 py-2 text-sm font-semibold text-content-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-500">{r.title}</a>)}
    </nav><div className="flex flex-wrap gap-2"><ExportButton className={secondary} onExport={async()=>{const {exportCombinedWorkbook}=await import('@/lib/business-report-export');exportCombinedWorkbook(report,start,asOf,fictional)}}>Export all reports XLSX</ExportButton><ExportButton className={secondary} onExport={async()=>{const {exportManagementPDF}=await import('@/lib/business-report-export');await exportManagementPDF(report,start,asOf,fictional)}}>Management summary PDF</ExportButton></div><ReportPackBuilder key={JSON.stringify([start,asOf,fictional,report.map(r=>r.id)])} reports={report} start={start} asOf={asOf} demo={fictional}/>{!connectorDemo&&<CustomDashboardBuilder key={sourceOrg||"local"} reports={report} workspaceId={sourceOrg||undefined}/> }{report.some(r=>r.id==='customers')&&<CustomerLtvScenario report={report.find(r=>r.id==='customers')}/>}{report.filter(r=>r.id==='inventory').map(r=><InventoryDemandScenario key={r.id} report={r}/>)}<ReportEvidencePanel reports={report}/><ManagementScorecard reports={report} start={start} asOf={asOf}/><ReportExplorer reports={report}/>{report.map(r=><article id={'report-'+r.id} key={r.id} className={card+' scroll-mt-24'}><div className="flex flex-wrap justify-between gap-3"><h3 className="text-xl font-bold">{r.title}</h3><ExportButton className={secondary} onExport={()=>download((connectorDemo?(xeroDemo?'fictional-xero-demo-':'fictional-shopify-demo-'):'')+r.id+'-report.csv',reportCSV(r))}><ArrowDownToLine size={16}/> Export CSV</ExportButton></div><div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">{r.metrics.map(([k,v])=><div className="rounded-xl bg-surface-muted p-3" key={k}><p className="text-xs text-content-muted">{k}</p><p className="mt-2 text-xl font-bold break-words">{v}</p></div>)}</div><p className="mt-4 text-xs text-content-muted">{r.note}</p>{r.actions&&r.actions.length>0&&<aside className="mt-4 rounded-xl border border-brand/30 bg-brand-muted p-4"><h4 className="font-bold text-content-primary">What to review next</h4><ul className="mt-2 space-y-2 text-sm text-content-primary">{r.actions.map(action=><li key={action}>• {action}</li>)}</ul></aside>}<ResultsTable columns={r.columns} rows={r.rows} title={r.title}/>{r.details?.map(detail=><details className="mt-4 rounded-xl border border-border-subtle p-4" key={detail.id}><summary className="cursor-pointer font-semibold">{detail.title} · {detail.rows.length.toLocaleString('en-IN')} rows</summary><ResultsTable columns={detail.columns} rows={detail.rows} title={detail.title}/><ExportButton className={secondary+' mt-3'} onExport={()=>download((connectorDemo?(xeroDemo?'fictional-xero-demo-':'fictional-shopify-demo-'):'')+detail.id+'-report.csv',reportCSV(detail))}><ArrowDownToLine size={16}/> Export CSV</ExportButton></details>)}</article>)}</section>}
  {selected.invoice!==undefined&&selected.payables!==undefined&&<ForecastPanel key={String(selected.invoice)+'-'+String(selected.payables)+'-'+asOf+'-'+datasets[selected.invoice]?.csv.length+'-'+datasets[selected.payables]?.csv.length} invoiceCSV={datasets[selected.invoice]?.csv??''} payableCSV={datasets[selected.payables]?.csv??''} asOf={asOf} fictional={fictional}/>}
  <ReportHistory reports={report} periodStart={start} snapshotDate={asOf} fictional={fictional} sourceOrg={sourceOrg}/>
  <section className={card}><h2 className="font-bold text-xl">Further models and simulations</h2><p className="mt-2 text-sm text-content-muted">Use the connected reports to establish actuals. DCF needs future cash flow and WACC; a full three-statement forecast needs balances, cash flow and assumptions. Those are not inferred from a balance sheet or sales file alone.</p><div className="mt-3 flex flex-wrap gap-2"><Link href="/tools/financial-modelling" className={secondary}>Financial modelling</Link><Link href="/tools/3-statement-model" className={secondary}>Three-statement model</Link><Link href="/tools/dcf-valuation-model" className={secondary}>DCF valuation</Link><Link href="/business-solutions/planning" className={secondary}>Planning & pricing</Link></div></section></div>
}
