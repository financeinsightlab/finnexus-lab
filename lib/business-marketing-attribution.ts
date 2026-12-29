import {InputError,parseCSV,parseMoney,analyzeEcommerce} from './business-intelligence';
export const ATTRIBUTION_COLUMNS=['sales_channel','order_id','marketing_channel','campaign','weight_bps'] as const;
export const MARKETING_SPEND_COLUMNS=['spend_id','spend_date','marketing_channel','campaign','spend_inr'] as const;
const key=(...p:string[])=>JSON.stringify(p);
const text=(s:string)=>{if(!s||s.length>160)throw new InputError('Required source identifier missing or too long.');return s;};
const date=(s:string)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw new InputError('Use exact YYYY-MM-DD dates.');return s;};
function rows(csv:string,cols:readonly string[]){const [h,...body]=parseCSV(csv);if(!h||new Set(h).size!==h.length||cols.some(c=>!h.includes(c)))throw new InputError('Source headers must be unique and complete; use the template.');return body.map(r=>{if(r.length!==h.length)throw new InputError('Column count mismatch.');return Object.fromEntries(cols.map(c=>[c,r[h.indexOf(c)].trim()]));});}
type Credit={salesChannel:string;orderId:string;marketingChannel:string;campaign:string;bps:number};
type Campaign={channel:string;campaign:string;revenue:number;preAdContribution:number;orderBps:number;spend:number;spendRows:number};
/** Assign integer paise with exact total using deterministic largest-remainder distribution. */
function allocate(amount:number,weights:number[]){const absolute=Math.abs(amount),base=weights.map(w=>Math.floor(absolute*w/10000)),remaining=absolute-base.reduce((s,x)=>s+x,0),rank=weights.map((w,i)=>({i,remainder:(absolute*w)%10000})).sort((a,b)=>b.remainder-a.remainder||a.i-b.i);for(let i=0;i<remaining;i++)base[rank[i].i]++;return base.map(x=>amount<0?-x:x);}
export function marketingAttribution(orderCSV:string,attributionCSV:string,spendCSV:string,start:string,asOf:string){
 date(start);date(asOf);if(start>asOf)throw new InputError('Period start must precede as-of date.');
 const all=analyzeEcommerce(orderCSV,'0001-01-01',asOf).rows,orders=all.filter(x=>x.date>=start),lookup=new Map(all.map(x=>[key(x.channel,x.id),x]));
 if(!orders.length)throw new InputError('Provide order data for the selected period.');
 const credits=new Map<string,Credit[]>(),seen=new Set<string>();
 for(const r of rows(attributionCSV,ATTRIBUTION_COLUMNS)){
  if(!/^\d{1,5}$/.test(r.weight_bps)||Number(r.weight_bps)<1||Number(r.weight_bps)>10000)throw new InputError('Attribution credit must be an integer 1–10,000 basis points.');
  const c={salesChannel:text(r.sales_channel),orderId:text(r.order_id),marketingChannel:text(r.marketing_channel),campaign:text(r.campaign),bps:Number(r.weight_bps)},orderKey=key(c.salesChannel,c.orderId),k=key(c.salesChannel,c.orderId,c.marketingChannel,c.campaign);
  if(!lookup.has(orderKey))throw new InputError('Attribution source contains an order not in the supplied order file.');
  if(seen.has(k))throw new InputError('Duplicate campaign credit for an order. Combine source credits explicitly.');seen.add(k);const list=credits.get(orderKey)??[];list.push(c);credits.set(orderKey,list);
 }
 for(const list of credits.values())if(list.reduce((s,x)=>s+x.bps,0)!==10000)throw new InputError('Every attributed order must have exactly 10,000 basis points of supplied credit. Do not normalize incomplete assignments.');
 const campaigns=new Map<string,Campaign>();
 const group=(channel:string,campaign:string)=>{const k=key(channel,campaign),g=campaigns.get(k)??{channel,campaign,revenue:0,preAdContribution:0,orderBps:0,spend:0,spendRows:0};campaigns.set(k,g);return g;};
 const spendIds=new Set<string>();
 for(const r of rows(spendCSV,MARKETING_SPEND_COLUMNS)){
  const id=text(r.spend_id),day=date(r.spend_date),channel=text(r.marketing_channel),campaign=text(r.campaign),spend=parseMoney(r.spend_inr,'Campaign spend');
  if(spendIds.has(key(channel,id)))throw new InputError('Duplicate spend line ID.');spendIds.add(key(channel,id));
  if(day>asOf)throw new InputError('Spend source has a transaction after the selected as-of date.');
  if(day<start)continue;const g=group(channel,campaign);g.spend+=spend;g.spendRows++;
 }
 const audit:{orderId:string;salesChannel:string;marketingChannel:string;campaign:string;bps:number;revenue:number;preAdContribution:number}[]=[],unattributed:{orderId:string;salesChannel:string;date:string;revenue:number}[]=[];
 let net=0,attributedRevenue=0,matchedOrderCount=0;
 for(const order of orders){
  net+=order.net;const list=credits.get(key(order.channel,order.id));if(!list){unattributed.push({orderId:order.id,salesChannel:order.channel,date:order.date,revenue:order.net});continue;}
  matchedOrderCount++;attributedRevenue+=order.net;
  const lines=[...list].sort((a,b)=>key(a.marketingChannel,a.campaign).localeCompare(key(b.marketingChannel,b.campaign))),weights=lines.map(x=>x.bps),revenue=allocate(order.net,weights),contribution=allocate(order.net-order.fees-order.shipping-order.cogs,weights);
  lines.forEach((x,i)=>{const g=group(x.marketingChannel,x.campaign);g.revenue+=revenue[i];g.preAdContribution+=contribution[i];g.orderBps+=x.bps;audit.push({orderId:order.id,salesChannel:order.channel,marketingChannel:x.marketingChannel,campaign:x.campaign,bps:x.bps,revenue:revenue[i],preAdContribution:contribution[i]});});
 }
 const result=[...campaigns.values()].sort((a,b)=>b.spend-a.spend||a.channel.localeCompare(b.channel)||a.campaign.localeCompare(b.campaign)).map(g=>({...g,roas:g.spendRows&&g.spend>0?Number((g.revenue/g.spend).toFixed(3)):null,afterSpend:g.spendRows?g.preAdContribution-g.spend:null}));
 return {campaigns:result,audit,unattributed,net,attributedRevenue,matchedOrderCount,orderCount:orders.length,coverage:net>0?Number((attributedRevenue/net*100).toFixed(2)):null};
}
