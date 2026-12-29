import type {WorkbookResult} from './business-data-workbench';
type Table={id:string;title:string;columns:string[];rows:(string|number)[][]};
type Answer={text:string;note:string;rows:(string|number)[][];columns:string[];supported:boolean};
const norm=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
const moneyColumns=new Map<string,readonly string[]>([
 ['cash:collections',['Open INR']],['cash:negative-contribution',['Revenue INR','Direct cost INR','Contribution INR']],['cash:aging',['Open amount INR']],
]);
export function evidenceTables(r:WorkbookResult):Table[]{return[{id:'summary',title:r.title,columns:r.columns,rows:r.rows},...(r.details??[])];}
export function queryEvidenceTable(report:WorkbookResult,tableId:string,question:string):Answer{
 const table=evidenceTables(report).find(x=>x.id===tableId);const note='Only selected calculated rows; no missing values imputed, predictions or external AI. '+report.note;
 const unsupported=(text:string):Answer=>({text,note,rows:[],columns:[],supported:false});
 if(!table)return unsupported('Choose a calculated evidence table.');
 const original=question.trim().slice(0,200),q=norm(original);
 const evidence=(text:string,rows:(string|number)[][]=[]):Answer=>({text,note,rows,columns:rows.length?table.columns:[],supported:true});
 if(/^(how many rows|count rows|row count)\??$/.test(q))return evidence(table.rows.length+' calculated rows in '+table.title+'.');
 const match=/^(highest|lowest|top [1-5] by|sum|average) (.+?)\??$/i.exec(original);
 if(match){
  const op=norm(match[1]),label=norm(match[2]),indices=table.columns.map((c,i)=>norm(c)===label?i:-1).filter(i=>i>=0);if(indices.length!==1)return unsupported('Use one exact displayed column label.');
  const index=indices[0],column=table.columns[index];const classification=table.columns.map((c,i)=>/^(currency|unit|source currency|reporting currency)$/i.test(c)?i:-1).filter(i=>i>=0);if(classification.some(i=>new Set(table.rows.map(r=>String(r[i]))).size>1))return unsupported('This table contains mixed currencies or units. Filter comparable source rows manually; ranking or aggregation is not meaningful.');const numeric=table.rows.map((r,i)=>({row:r,index:i,value:r[index]})).filter((x):x is {row:(string|number)[];index:number;value:number}=>typeof x.value==='number'&&Number.isFinite(x.value));
  if(!numeric.length)return unsupported('This selected column has no calculated numeric values.');
  const skipped=table.rows.length-numeric.length;const suffix=skipped?' '+skipped+' nonnumeric row(s) excluded.':'';
  if(op==='sum'||op==='average'){
   if(!moneyColumns.get(report.id+':'+table.id)?.includes(column))return unsupported('Aggregation is not enabled for this column because totals or averages may mix incompatible units or duplicated entities. Use highest/lowest or exact row lookup.');
   if(skipped)return unsupported('Aggregation withheld because the column has nonnumeric or missing values.');
   const scaled=numeric.map(x=>Math.round(x.value*100)),total=scaled.reduce((a,b)=>a+b,0);if(!Number.isSafeInteger(total))return unsupported('Calculated total exceeds safe numeric limits.');
   const val=(op==='sum'?total:total/numeric.length)/100;
   return evidence((op==='sum'?'Sum':'Average')+' of '+column+' across '+numeric.length+' displayed row(s): '+val.toLocaleString('en-IN',{maximumFractionDigits:2})+'.');
  }
  const sorted=[...numeric].sort((a,b)=>(op==='lowest'?a.value-b.value:b.value-a.value)||a.index-b.index),top=Number(/^top ([1-5]) by$/.exec(op)?.[1]??1),cutoff=sorted[Math.min(top,sorted.length)-1].value;
  const picked=top===1&&(!op.startsWith('top '))?sorted.filter(x=>x.value===cutoff):sorted.slice(0,top);
  const text=op.startsWith('top ')?'Top '+Math.min(top,sorted.length)+' by '+column+'. Highest value '+sorted[0].value+'.':(op==='highest'?'Highest':'Lowest')+' '+column+': '+cutoff+'. '+picked.length+' matching row(s).';
  return evidence(text+suffix+(picked.length>5?' First 5 matching rows shown.':''),picked.slice(0,5).map(x=>x.row));
 }
 const filter=/^show rows where (.+?) is (.+?)\??$/i.exec(original);
 if(filter){const index=table.columns.findIndex(c=>norm(c)===norm(filter[1]));if(index<0)return unsupported('Use an exact displayed column label.');const v=filter[2].trim(),matches=table.rows.filter(r=>String(r[index])===v);
  return evidence(matches.length+' exact matching row(s) for '+table.columns[index]+'.'+(matches.length>5?' First 5 shown.':''),matches.slice(0,5));
 }
 return unsupported('Try: highest <column>, lowest <column>, top 3 by <column>, how many rows, or show rows where <column> is <exact value>. Unsupported questions never invent an answer.');
}
