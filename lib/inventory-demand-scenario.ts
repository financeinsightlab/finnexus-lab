import {InputError} from './business-intelligence';
export type InventoryScenarioInput={sku:string;channel:string;stock:number;cost:number;sold:number;period:number;lead:number;safety:number};
export type InventoryScenarioAssumptions={demandChangePct:string;reviewDays:string;leadDelayDays:string};
function numeric(raw:string,label:string,low:number,high:number,whole=false){
 if(!/^-?\d+(?:\.\d+)?$/.test(raw.trim()))throw new InputError(label+': enter a number.');
 const n=Number(raw);if(!Number.isFinite(n)||n<low||n>high||(whole&&!Number.isInteger(n)))throw new InputError(label+': enter '+low+' to '+high+(whole?' (whole days)':'')+'.');return n;
}
export function inventoryDemandScenario(input:InventoryScenarioInput[],assumptions:InventoryScenarioAssumptions){
 const change=numeric(assumptions.demandChangePct,'Demand change (%)',-100,300);
 const review=numeric(assumptions.reviewDays,'Coverage after lead time',0,90,true);
 const delay=numeric(assumptions.leadDelayDays,'Delivery delay days',0,90,true);
 const rows=input.map(x=>{
  if(!x.sku||!x.channel||!Number.isFinite(x.cost)||x.cost<0||![x.stock,x.sold,x.period,x.lead,x.safety].every(Number.isSafeInteger)||x.stock<0||x.sold<0||x.period<1||x.period>366||x.lead<0||x.lead>365||x.safety<0)throw new InputError('Invalid inventory basis. Recalculate from a valid source.');
  const daily=x.sold*(100+change)/(100*x.period),lead=x.lead+delay;
  const cover=daily>0?x.stock/daily:null,leadNeed=Math.ceil(daily*lead),reorder=Math.ceil(daily*lead+x.safety);
  const shortageBeforeArrival=Math.max(0,leadNeed-x.stock), target=Math.ceil(daily*(lead+review)+x.safety);
  const order=Math.max(0,target-x.stock),spend=order*x.cost;
  if(!Number.isSafeInteger(order)||!Number.isFinite(spend)||spend>Number.MAX_SAFE_INTEGER/5000)throw new InputError('Scenario exceeds the inventory calculation precision limit.');
  return {...x,daily,lead,cover,shortageBeforeArrival,reorder,order,spend,stockoutRisk:daily>0&&(x.stock===0||shortageBeforeArrival>0),stagnant:x.sold===0&&x.stock>0};
 }).sort((a,b)=>b.shortageBeforeArrival-a.shortageBeforeArrival||b.order-a.order);
 const totals=rows.reduce((a,r)=>({risk:a.risk+Number(r.stockoutRisk),noMovement:a.noMovement+Number(r.stagnant),totalUnits:a.totalUnits+r.order,totalCost:a.totalCost+r.spend}),{risk:0,noMovement:0,totalUnits:0,totalCost:0});
 if(totals.totalCost>Number.MAX_SAFE_INTEGER||!Number.isSafeInteger(totals.totalUnits))throw new InputError('Scenario totals exceed the precision limit.');
 return {rows,...totals,change,review,delay};
}
