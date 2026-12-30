import {calculateConnected,identifyDataset,SCHEMAS,type DatasetSchema,type LocalDataset} from './business-data-workbench';
import {compareNumericMetrics} from './business-report-history';
import {DATASET_FILE_LIMIT} from './business-dataset-policy';
import {readBusinessXlsx} from './business-xlsx';
import {tabularToCSV} from './business-tabular-formats';

export async function parseSavedSource(fileName:string,buffer:ArrayBuffer):Promise<LocalDataset[]>{
 if(buffer.byteLength===0||buffer.byteLength>DATASET_FILE_LIMIT)throw Error('File must be nonempty and no larger than 2 MB.');
 if(/\.xlsx$/i.test(fileName)){
  const workbook=await readBusinessXlsx(buffer);
  return workbook.datasets.map(d=>({name:fileName+' · '+d.name,csv:d.csv}));
 }
 if(!/\.(csv|tsv|json)$/i.test(fileName))throw Error('Only CSV, XLSX, TSV and flat JSON sources are supported.');
 const text=new TextDecoder('utf-8',{fatal:true}).decode(buffer),csv=/\.csv$/i.test(fileName)?text:tabularToCSV(text,/\.tsv$/i.test(fileName)?'tsv':'json');
 identifyDataset(csv);
 return [{name:fileName,csv}];
}
export function binaryToBase64(buffer:ArrayBuffer){
 const byteArray=new Uint8Array(buffer);
 if(!byteArray.length||byteArray.length>DATASET_FILE_LIMIT)throw Error('Choose a nonempty file up to 2 MB.');
 let raw='';for(let i=0;i<byteArray.length;i+=16384)raw+=String.fromCharCode(...byteArray.subarray(i,i+16384));
 return btoa(raw);
}
function selectComparableInputs(data:LocalDataset[]){
 if(data.length<1||data.length>12)throw Error('Select 1–12 compatible worksheets per comparison period.');
 const roles:Partial<Record<DatasetSchema,string>>={},info=data.map(d=>({dataset:d,details:identifyDataset(d.csv)}));
 for(const schema of SCHEMAS){
  const matches=info.filter(x=>x.details.compatibility.some(c=>c.id===schema.id&&!c.missing.length));
  if(matches.length>1)throw Error('More than one source matches '+schema.title+'. Select one per period, or map the sources in Workbench and compare saved report summaries.');
  if(matches.length===1)roles[schema.id]=matches[0].dataset.csv;
 }
 return roles;
}
const validDate=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function compareWorkspacePeriods(a:LocalDataset[],b:LocalDataset[],startA:string,endA:string,startB:string,endB:string){
 if(![startA,endA,startB,endB].every(validDate)||startA>endA||startB>endB)throw Error('Enter valid start and end dates for both comparison periods.');
 const prior=calculateConnected(selectComparableInputs(a),startA,endA),later=calculateConnected(selectComparableInputs(b),startB,endB);
 const reports=later.reports.flatMap(report=>{
  const earlier=prior.reports.find(x=>x.id===report.id);if(!earlier)return [];
  return [{id:report.id,title:report.title,rows:report.metrics.flatMap(([metric,after])=>{
   const before=earlier.metrics.find(([name])=>name===metric)?.[1];
   if(before===undefined)return [];
   return [{metric,before,after,difference:compareNumericMetrics(before,after)}];
  })}];
 }).filter(r=>r.rows.length);
 return {reports,errors:[...prior.errors.map(x=>'Period A: '+x),...later.errors.map(x=>'Period B: '+x)]};
}
