import {InputError,parseCSV,analyzeEcommerce} from './business-intelligence';
export const TOUCHPOINT_COLUMNS=['sales_channel','order_id','event_id','event_time_utc','conversion_time_utc','marketing_channel','campaign'] as const;
const models=['First touch','Last touch','Linear','7-day half-life'] as const;
type Model=typeof models[number];
const key=(...p:string[])=>JSON.stringify(p);
const timestamp=(s:string)=>{if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().replace('.000Z','Z')!==s)throw new InputError('Use exact UTC timestamps YYYY-MM-DDTHH:mm:ssZ.');return Date.parse(s);};
const id=(s:string)=>{if(!s||s.length>160)throw new InputError('Touchpoint source identifier missing or too long.');return s;};
const DAY=86400000;
type Touch={eventId:string;channel:string;campaign:string;time:number;conversion:number};
function allocate(value:number,weights:number[]){const sum=weights.reduce((s,x)=>s+x,0);if(sum<=0)throw new InputError('No eligible attribution weight.');const exact=weights.map(x=>value*x/sum),amounts=exact.map(Math.floor),remain=value-amounts.reduce((s,x)=>s+x,0),rank=exact.map((x,i)=>({i,remainder:x-amounts[i]})).sort((a,b)=>b.remainder-a.remainder||a.i-b.i);if(remain<0||remain>rank.length)throw new InputError('Allocation exceeds rounding limits.');for(let i=0;i<remain;i++)amounts[rank[i].i]++;return amounts;}
export function compareTouchModels(source:string,touchpoints:string,start:string,asOf:string){
 const orders=analyzeEcommerce(source,start,asOf).rows,all=analyzeEcommerce(source,'0001-01-01',asOf).rows,lookup=new Map(all.map(o=>[key(o.channel,o.id),o]));if(start>asOf||!orders.length)throw new InputError('Provide orders within a valid selected period.');
 const [h,...raw]=parseCSV(touchpoints);if(new Set(h).size!==h.length||TOUCHPOINT_COLUMNS.some(c=>!h.includes(c)))throw new InputError('Use the supplied touchpoint template.');
 const seen=new Set<string>(),events=new Map<string,Touch[]>(),conversionByOrder=new Map<string,number>();let excludedOld=0;
 for(const row of raw){if(row.length!==h.length)throw new InputError('Touchpoint row column mismatch.');const r=Object.fromEntries(TOUCHPOINT_COLUMNS.map(c=>[c,row[h.indexOf(c)]])),k=key(id(r.sales_channel),id(r.order_id)),o=lookup.get(k),eventId=id(r.event_id),time=timestamp(r.event_time_utc),conversion=timestamp(r.conversion_time_utc),channel=id(r.marketing_channel),campaign=id(r.campaign);
  if(!o)throw new InputError('Touchpoint order does not exist in the supplied order export.');if(seen.has(eventId))throw new InputError('Duplicate touchpoint event ID.');seen.add(eventId);
  if(new Date(conversion).toISOString().slice(0,10)!==o.date||time>conversion)throw new InputError('Touchpoint must precede or equal its supplied conversion, which must match the UTC order day.');
  if(conversionByOrder.has(k)&&conversionByOrder.get(k)!==conversion)throw new InputError('Conflicting conversion timestamp for one order.');conversionByOrder.set(k,conversion);
  if(o.date<start)continue;if(conversion-time>30*DAY){excludedOld++;continue;}const list=events.get(k)??[];list.push({eventId,channel,campaign,time,conversion});events.set(k,list);
 }
 const grouped=new Map<string,{model:Model;channel:string;campaign:string;revenue:number}>(),audit:{model:Model;channel:string;campaign:string;order:string;salesChannel:string;event:string;amount:number}[]=[],uncredited:{channel:string;order:string;net:number}[]=[];let attributed=0,totalNet=0,eligibleOrders=0;
 for(const o of orders){totalNet+=o.net;const list=events.get(key(o.channel,o.id));if(!list?.length){uncredited.push({channel:o.channel,order:o.id,net:o.net});continue;}eligibleOrders++;attributed+=o.net;list.sort((a,b)=>a.time-b.time||a.eventId.localeCompare(b.eventId));const first=list[0].time,last=list.at(-1)!.time;
  for(const model of models){const weights=list.map(x=>model==='First touch'?Number(x.time===first):model==='Last touch'?Number(x.time===last):model==='Linear'?1:Math.pow(2,-(x.conversion-x.time)/(7*DAY)));const allocated=allocate(o.net,weights);
   for(const [i,e] of list.entries()){if(weights[i]===0)continue;const k=key(model,e.channel,e.campaign),g=grouped.get(k)??{model,channel:e.channel,campaign:e.campaign,revenue:0};g.revenue+=allocated[i];if(!Number.isSafeInteger(g.revenue))throw new InputError('Attribution total exceeds safe bounds.');grouped.set(k,g);audit.push({model,channel:e.channel,campaign:e.campaign,order:o.id,salesChannel:o.channel,event:e.eventId,amount:allocated[i]});}
  }
 }
 return {models,groups:[...grouped.values()],audit,uncredited,excludedOld,eligibleOrders,totalOrders:orders.length,attributed,totalNet,coverage:totalNet>0?Number((attributed/totalNet*100).toFixed(2)):null,totals:models.map(model=>({model,revenue:[...grouped.values()].filter(x=>x.model===model).reduce((s,x)=>s+x.revenue,0)}))};
}
