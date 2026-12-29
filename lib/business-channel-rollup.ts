import {marketingAttribution} from './business-marketing-attribution';
type Attribution=ReturnType<typeof marketingAttribution>;
/** Aggregate actual assigned order credits and independently supplied spend, without averaging ROAS. */
export function channelRollup(r:Attribution){
 const marketing=new Map<string,{channel:string;campaigns:number;missingSpend:number;revenue:number;suppliedSpend:number;preAdContribution:number;weightedOrders:number}>();
 for(const c of r.campaigns){const g=marketing.get(c.channel)??{channel:c.channel,campaigns:0,missingSpend:0,revenue:0,suppliedSpend:0,preAdContribution:0,weightedOrders:0};g.campaigns++;if(!c.spendRows)g.missingSpend++;g.revenue+=c.revenue;g.suppliedSpend+=c.spend;g.preAdContribution+=c.preAdContribution;g.weightedOrders+=c.orderBps;marketing.set(c.channel,g);}
 const channels=[...marketing.values()].map(g=>({...g,roas:g.missingSpend===0&&g.suppliedSpend>0?Number((g.revenue/g.suppliedSpend).toFixed(3)):null,afterSpend:g.missingSpend===0?g.preAdContribution-g.suppliedSpend:null})).sort((a,b)=>b.revenue-a.revenue);
 const covered=new Map<string,{salesChannel:string;marketingChannel:string;revenue:number;preAdContribution:number;orderBps:number}>();
 const sales=new Map<string,{channel:string;attributed:number;unattributed:number;creditedOrderIds:Set<string>;unassignedOrderIds:Set<string>}>();
 const getSales=(channel:string)=>{const x=sales.get(channel)??{channel,attributed:0,unattributed:0,creditedOrderIds:new Set<string>(),unassignedOrderIds:new Set<string>()};sales.set(channel,x);return x;};
 for(const o of r.audit){const k=JSON.stringify([o.salesChannel,o.marketingChannel]),g=covered.get(k)??{salesChannel:o.salesChannel,marketingChannel:o.marketingChannel,revenue:0,preAdContribution:0,orderBps:0};g.revenue+=o.revenue;g.preAdContribution+=o.preAdContribution;g.orderBps+=o.bps;covered.set(k,g);const s=getSales(o.salesChannel);s.attributed+=o.revenue;s.creditedOrderIds.add(o.orderId);}
 for(const o of r.unattributed){const s=getSales(o.salesChannel);s.unattributed+=o.revenue;s.unassignedOrderIds.add(o.orderId);}
 return {channels,matrix:[...covered.values()].sort((a,b)=>a.salesChannel.localeCompare(b.salesChannel)||a.marketingChannel.localeCompare(b.marketingChannel)),sales:[...sales.values()].map(s=>({channel:s.channel,attributed:s.attributed,unattributed:s.unattributed,creditedOrders:s.creditedOrderIds.size,unassignedOrders:s.unassignedOrderIds.size,coverage:s.attributed+s.unattributed>0?Number((s.attributed/(s.attributed+s.unattributed)*100).toFixed(2)):null}))};
}
