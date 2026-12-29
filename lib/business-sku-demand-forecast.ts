import {InputError,parseCSV} from './business-intelligence';
import {inventoryReport} from './business-planning';
export const SKU_DEMAND_COLUMNS=['sku','channel','demand_week_start','observed_sales_units','week_availability'] as const;
const DAY=86400000,WEEK=7*DAY;
function iso(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw new InputError('Use a valid ISO date.');return Date.parse(value);}
const format=(v:number)=>new Date(v).toISOString().slice(0,10);
type Observation={week:number;units:number;available:boolean};
export function skuDemandForecast(csv:string,asOf:string,stockCsv?:string){
 const [header,...raw]=parseCSV(csv);
 if(new Set(header).size!==header.length||SKU_DEMAND_COLUMNS.some(k=>!header.includes(k)))throw new InputError('Use the weekly SKU demand history template.');
 const date=iso(asOf),weekday=new Date(date).getUTCDay(),monday=date-((weekday+6)%7)*DAY,lastComplete=weekday===0?monday:monday-WEEK;
 const groups=new Map<string,{sku:string,channel:string,observations:Observation[]}>();
 for(const row of raw){if(row.length!==header.length)throw new InputError('SKU history row has an invalid column count.');const get=(key:string)=>row[header.indexOf(key)].trim();const sku=get('sku'),channel=get('channel'),week=iso(get('demand_week_start')),unitsText=get('observed_sales_units'),availability=get('week_availability');
  if(!sku||!channel||sku.length>100||channel.length>100)throw new InputError('Provide valid SKU and channel.');if(new Date(week).getUTCDay()!==1||week>lastComplete)throw new InputError('Use completed Monday-Sunday weeks only.');
  if(!/^\d{1,8}$/.test(unitsText))throw new InputError('Observed sales must be nonnegative whole units.');if(!['IN_STOCK','STOCKOUT_OR_UNKNOWN'].includes(availability))throw new InputError('Declare IN_STOCK or STOCKOUT_OR_UNKNOWN for each complete week.');
  const key=JSON.stringify([sku,channel]),g=groups.get(key)??{sku,channel,observations:[]};if(g.observations.some(x=>x.week===week))throw new InputError('Duplicate SKU/channel/week.');g.observations.push({week,units:Number(unitsText),available:availability==='IN_STOCK'});groups.set(key,g);
 }
 const inventory=new Map<string,ReturnType<typeof inventoryReport>['rows'][number]>(stockCsv?inventoryReport(stockCsv).rows.map(x=>[JSON.stringify([x.sku,x.channel]),x]):[]);
 const results=[...groups.entries()].map(([key,g])=>{
  const series=g.observations.sort((a,b)=>a.week-b.week),count=series.length;
  const no=(status:string)=>({sku:g.sku,channel:g.channel,count,status,method:null,mae:null,weekly:null,stock:null,reorder:null,gap:null});
  if(count<8||count>52||series.some((x,i)=>x.week!==series[0].week+i*WEEK)||series.at(-1)!.week!==lastComplete)return no('Need 8-52 consecutive completed weeks ending at the last full week');
  if(series.some(x=>!x.available))return no('Stockout/unknown availability: observed sales may understate demand');
  const start=count-Math.min(6,Math.max(3,Math.floor(count/4)));
  const pred=(i:number,method:string)=>method==='Last observed'?series[i-1].units:series.slice(i-4,i).reduce((a,x)=>a+x.units,0)/4;
  const scored=['Last observed','Trailing 4-week average'].map(method=>({method,mae:series.slice(start).reduce((a,x,j)=>a+Math.abs(x.units-pred(start+j,method)),0)/(count-start),weekly:pred(count,method)})).sort((a,b)=>a.mae-b.mae||a.method.localeCompare(b.method));
  const best=scored[0],basis=inventory.get(key),reorder=basis?Math.ceil(best.weekly/7*basis.lead+basis.safety):null;
  return {sku:g.sku,channel:g.channel,count,status:basis?'Forecast and supplied-stock review':'Forecast only; no matching stock basis',...best,stock:basis?.stock??null,reorder,gap:reorder===null?null:Math.max(0,reorder-basis!.stock)};
 });
 return {results,nextWeek:format(lastComplete+WEEK),forecastable:results.filter(r=>r.weekly!==null).length,flagged:results.filter(r=>r.weekly===null).length,matched:results.filter(r=>r.reorder!==null).length};
}