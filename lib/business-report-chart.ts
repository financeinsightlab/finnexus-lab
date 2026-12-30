export type ChartMode='rows'|'sum'|'average';
export type ChartTable={columns:string[];rows:(string|number)[][]};
export function chartMixedCurrencies(table:ChartTable){
 const indices=table.columns.flatMap((name,i)=>/^(?:source )?currency(?: code)?$/i.test(name.trim())?[i]:[]);
 return indices.some(i=>new Set(table.rows.map(r=>String(r[i]??'').trim().toUpperCase()).filter(Boolean)).size>1||table.rows.some(r=>!String(r[i]??'').trim()));
}
export function canSumChartMetric(name:string){return !/(?:%|percent|ratio|\brate\b|per\s|average|mean|unit price)/i.test(name);}
export function calculateChart(table:ChartTable,dimension:number,metric:number,mode:ChartMode){
 if(chartMixedCurrencies(table))return {bars:[],excluded:0,total:0,error:'Mixed or missing source currencies are not charted together.'};
 if(!Number.isInteger(dimension)||!Number.isInteger(metric)||dimension<0||metric<0||dimension>=table.columns.length||metric>=table.columns.length||dimension===metric)return {bars:[],excluded:0,total:0,error:'Select different label and numeric columns.'};
 if(mode==='sum'&&!canSumChartMetric(table.columns[metric]))return {bars:[],excluded:0,total:0,error:'This rate, ratio or average should not be summed.'};
 let excluded=0;const groups=new Map<string,{label:string;value:number;count:number;row:number}>();
 for(const [i,row] of table.rows.entries()){
  const value=row[metric],label=String(row[dimension]??'').trim();
  if(typeof value!=='number'||!Number.isFinite(value)||!label){excluded++;continue;}
  const key=mode==='rows'?String(i):label,g=groups.get(key)??{label,value:0,count:0,row:i+1};g.value+=value;g.count++;groups.set(key,g);
 }
 const bars=[...groups.values()].map(g=>({...g,value:mode==='average'?g.value/g.count:g.value})).sort((a,b)=>Math.abs(b.value)-Math.abs(a.value)||a.row-b.row);
 if(bars.some(b=>!Number.isFinite(b.value)))return {bars:[],excluded,total:0,error:'Chart total exceeds supported numeric range.'};
 return {bars:bars.slice(0,12),excluded,total:bars.length,error:null};
}
