import {InputError,parseCSV,parseMoney,analyzeEcommerce} from './business-intelligence';
export const ORDER_COST_PLAN_COLUMNS=['channel','order_id','sku','order_date','currency','planned_gross_sales','planned_discounts','planned_refunds','planned_marketplace_fees','planned_shipping_cost','planned_ad_cost','planned_net_cogs'] as const;
const fields=['gross','discount','refund','fees','shipping','ads','cogs'] as const;
type Amounts=Record<typeof fields[number],number>;
const key=(channel:string,id:string)=>JSON.stringify([channel,id]);
const profit=(x:Amounts)=>x.gross-x.discount-x.refund-x.fees-x.shipping-x.ads-x.cogs;
const blank=():Amounts=>({gross:0,discount:0,refund:0,fees:0,shipping:0,ads:0,cogs:0});
const dateValid=(d:string)=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
function add(a:Amounts,b:Amounts){for(const k of fields){a[k]+=b[k];if(!Number.isSafeInteger(a[k]))throw new InputError('Order variance totals exceed safe calculation limits.');}}
export function orderCostVariance(orders:string,source:string,start:string,asOf:string){
 const actual=analyzeEcommerce(orders,start,asOf).rows,[h,...raw]=parseCSV(source);
 if(new Set(h).size!==h.length||ORDER_COST_PLAN_COLUMNS.some(k=>!h.includes(k)))throw new InputError('Use the planned order cost template.');
 const plans=new Map<string,{channel:string;id:string;sku:string;date:string;values:Amounts}>(),seen=new Set<string>();
 for(const row of raw){if(row.length!==h.length)throw new InputError('Planned order row column mismatch.');const r=Object.fromEntries(ORDER_COST_PLAN_COLUMNS.map(k=>[k,row[h.indexOf(k)]]));
  if(!r.channel||!r.order_id||!r.sku||!dateValid(r.order_date)||r.order_date>asOf||r.currency!=='INR')throw new InputError('Planned order needs channel, ID, SKU, valid date through snapshot and INR currency.');
  const k=key(r.channel,r.order_id);if(seen.has(k))throw new InputError('Duplicate planned channel/order ID.');seen.add(k);
  const v={gross:parseMoney(r.planned_gross_sales),discount:parseMoney(r.planned_discounts),refund:parseMoney(r.planned_refunds),fees:parseMoney(r.planned_marketplace_fees),shipping:parseMoney(r.planned_shipping_cost),ads:parseMoney(r.planned_ad_cost),cogs:parseMoney(r.planned_net_cogs)};
  if(v.discount+v.refund>v.gross)throw new InputError('Planned discount and refund exceed planned gross sales.');
  if(r.order_date>=start)plans.set(k,{channel:r.channel,id:r.order_id,sku:r.sku,date:r.order_date,values:v});
 }
 const rows=[];const planTotal=blank(),actualTotal=blank();let matched=0,missingPlan=0,missingActual=0,mismatch=0;
 for(const a of actual){const k=key(a.channel,a.id),p=plans.get(k);if(!p){missingPlan++;rows.push({channel:a.channel,id:a.id,sku:a.sku,date:a.date,status:'No planned record',plan:null,actual:a});continue;}
  plans.delete(k);if(p.sku!==a.sku||p.date!==a.date){mismatch++;rows.push({channel:a.channel,id:a.id,sku:a.sku,date:a.date,status:'SKU/date mismatch — excluded',plan:p.values,actual:a});continue;}
  matched++;add(planTotal,p.values);add(actualTotal,a);rows.push({channel:a.channel,id:a.id,sku:a.sku,date:a.date,status:'Comparable',plan:p.values,actual:a});
 }
 for(const p of plans.values()){missingActual++;rows.push({channel:p.channel,id:p.id,sku:p.sku,date:p.date,status:'No actual record',plan:p.values,actual:null});}
 if(!rows.length)throw new InputError('No orders in the selected period.');
 const components=fields.map(k=>({component:k,planned:planTotal[k],actual:actualTotal[k],profitEffect:k==='gross'?actualTotal[k]-planTotal[k]:planTotal[k]-actualTotal[k]}));
 const groups=new Map<string,{channel:string;sku:string;matched:number;planned:number;actual:number}>();
 for(const r of rows){if(r.status!=='Comparable'||!r.plan||!r.actual)continue;const k=JSON.stringify([r.channel,r.sku]),g=groups.get(k)??{channel:r.channel,sku:r.sku,matched:0,planned:0,actual:0};g.matched++;g.planned+=profit(r.plan);g.actual+=profit(r.actual);groups.set(k,g);}
 return {rows,components,groups:[...groups.values()],matched,missingPlan,missingActual,mismatch,plannedProfit:matched?profit(planTotal):null,actualProfit:matched?profit(actualTotal):null,profitVariance:matched?profit(actualTotal)-profit(planTotal):null};
}
export const orderPlanProfit=profit;
