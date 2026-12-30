import type {WorkbookResult} from './business-data-workbench';
type Table={id:string;title:string;columns:string[];rows:(string|number)[][]};
type Answer={text:string;note:string;rows:(string|number)[][];columns:string[];supported:boolean};
const norm=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
const moneyColumns=new Map<string,readonly string[]>([
 ['cash:collections',['Open INR']],['cash:negative-contribution',['Revenue INR','Direct cost INR','Contribution INR']],['cash:aging',['Open amount INR']],
 ['orders:order-detail',['Net sales INR','Fees INR','Shipping INR','Ads INR','COGS INR','Contribution INR','Expected INR','Received INR']],
 ['orders:sku-channel',['Net sales INR','Contribution INR','Refunds INR','Settlement difference INR']],
 ['budget:budget-drivers',['Budget INR','Actual INR','Favorable variance INR']],
 ['commerce-line-profit:commerce-line-evidence',['Gross INR','Discount INR','Refund INR','Fees INR','Shipping INR','Ads INR','COGS INR','Contribution INR']],
]);
const groupColumns=new Map<string,readonly string[]>([
 ['cash:collections',['Customer','Project','Age bucket']],
 ['cash:negative-contribution',['Customer','Project']],
 ['orders:order-detail',['Channel','SKU']],
 ['orders:sku-channel',['Channel','SKU']],
 ['budget:budget-drivers',['Month','Department','Category','Kind']],
 ['commerce-line-profit:commerce-line-evidence',['Platform','Store','SKU']],
]);
export function evidenceTables(r:WorkbookResult):Table[]{return[{id:'summary',title:r.title,columns:r.columns,rows:r.rows},...(r.details??[])];}
export function queryEvidenceTable(report:WorkbookResult,tableId:string,question:string):Answer{
 let table=evidenceTables(report).find(x=>x.id===tableId);let note='Only selected calculated rows; no missing values imputed, predictions or external AI. '+report.note;
 const unsupported=(text:string):Answer=>({text,note,rows:[],columns:[],supported:false});
 if(!table)return unsupported('Choose a calculated evidence table.');
 let original=question.trim().slice(0,200);
 const condition=/^((?:sum|total|average|highest|lowest|top [1-5] by|count rows|how many rows|row count)(?: [\s\S]+?)?) where (.+?) is (.+?)\??$/i.exec(original);
 if(condition){
  const indices=table.columns.map((c,i)=>norm(c)===norm(condition[2])?i:-1).filter(i=>i>=0);
  if(indices.length!==1)return unsupported('Use one exact displayed filter column.');
  const index=indices[0],value=condition[3].trim();
  if(!value)return unsupported('Provide an exact filter value.');
  const comparable=(x:string|number)=>table?.columns[index]==='Age bucket'?String(x).replace(/[\u2013\u2014]/g,'-'):String(x);
  const filtered=table.rows.filter(r=>comparable(r[index])===comparable(value)),before=table.rows.length;
  note+=' Exact filter '+table.columns[index]+' is '+value+'; '+filtered.length+' of '+before+' calculated rows match.';
  table={...table,rows:filtered};original=condition[1].trim();
 }
 const q=norm(original);
 const evidence=(text:string,rows:(string|number)[][]=[]):Answer=>({text,note,rows,columns:rows.length?table.columns:[],supported:true});
 if(/^(how many rows|count rows|row count)\??$/.test(q))return evidence(table.rows.length+' calculated rows in '+table.title+'.');
 const grouped=/^(sum|total|average) (.+?) by (.+?)\??$/i.exec(original);
 if(grouped){
  const key=report.id+':'+table.id,op=norm(grouped[1]),metric=table.columns.filter(c=>norm(c)===norm(grouped[2])),group=table.columns.filter(c=>norm(c)===norm(grouped[3]));
  if(metric.length!==1||group.length!==1||!moneyColumns.get(key)?.includes(metric[0])||!groupColumns.get(key)?.includes(group[0]))return unsupported('Grouped calculation is enabled only for specific compatible amount and category columns in calculated evidence. Choose exact displayed labels.');
  const a=table.columns.indexOf(metric[0]),b=table.columns.indexOf(group[0]),classes=table.columns.map((c,i)=>/^(currency|unit|source currency|reporting currency)$/i.test(c)?i:-1).filter(i=>i>=0);
  if(classes.some(i=>new Set(table.rows.map(r=>String(r[i]))).size>1))return unsupported('Mixed currencies or units prevent grouped calculation.');
  if(!table.rows.length)return unsupported('The selected evidence table has no calculated rows.');
  const buckets=new Map<string,{units:number,count:number}>();
  for(const row of table.rows){const v=row[a],label=String(row[b]??'').trim();if(typeof v!=='number'||!Number.isFinite(v)||!label||/^(not supplied|n\/a|missing)$/i.test(label))return unsupported('Grouped calculation withheld because an amount or group is missing.');const scaled=Math.round(v*100),old=buckets.get(label)??{units:0,count:0};if(!Number.isSafeInteger(scaled)||!Number.isSafeInteger(old.units+scaled))return unsupported('Grouped total exceeds safe numeric limits.');buckets.set(label,{units:old.units+scaled,count:old.count+1});}
  const values=[...buckets.entries()].map(([label,g])=>[label,Math.round(op==='average'?g.units/g.count:g.units)/100,g.count] as [string,number,number]).sort((x,y)=>y[1]-x[1]||x[0].localeCompare(y[0]));
  return{text:(op==='average'?'Average':'Sum')+' of '+metric[0]+' by '+group[0]+': '+values.length+' group(s), '+table.rows.length+' calculated source rows.'+(values.length>10?' First 10 shown.':''),note,columns:[group[0],(op==='average'?'Average ':'Sum ')+metric[0],'Source rows'],rows:values.slice(0,10),supported:true};
 }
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
 return unsupported('Try: highest <column>, lowest <column>, top 3 by <column>, sum <amount column> by <category column>, how many rows, or sum <amount> where <column> is <exact value>, or show rows where <column> is <exact value>. Unsupported questions never invent an answer.');
}
