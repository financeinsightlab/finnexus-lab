import {InputError,parseCSV,parseMoney} from './business-intelligence';
export const PLAN_OPENING_COLUMNS=['opening_month','opening_cash_inr','opening_receivables_inr','opening_inventory_inr','opening_payables_inr'] as const;
export const PLAN_DRIVER_COLUMNS=['scenario','month','units','unit_price_inr','cogs_bps','payroll_inr','other_opex_inr','depreciation_inr','interest_inr','tax_bps','dso_days','dio_days','dpo_days','capex_inr','net_financing_inr'] as const;
function rows(csv:string,cols:readonly string[]){const [h,...body]=parseCSV(csv);if(!h||new Set(h).size!==h.length||cols.some(x=>!h.includes(x)))throw new InputError('Missing required driver headers; use the blank template.');return body.map(r=>{if(r.length!==h.length)throw new InputError('Column count mismatch.');return Object.fromEntries(cols.map(c=>[c,r[h.indexOf(c)].trim()]));});}
function month(s:string){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(s))throw new InputError('Use YYYY-MM months.');const y=Number(s.slice(0,4)),m=Number(s.slice(5,7));if(y<1900||y>2200)throw new InputError('Plan year outside 1900–2200.');return y*12+m-1;}
function calendarDays(s:string){const y=Number(s.slice(0,4)),m=Number(s.slice(5,7));return new Date(Date.UTC(y,m,0)).getUTCDate();}
function whole(s:string,max:number,label:string){if(!/^\d{1,8}$/.test(s)||Number(s)>max)throw new InputError(label+' must be a whole number from 0 to '+max+'.');return Number(s);}
function safe(v:number){if(!Number.isSafeInteger(v)||Math.abs(v)>100_000_000_000_000)throw new InputError('Projected amount exceeds a safe calculation limit.');return v;}
function ratio(v:number,multiplier:number,divisor:number){const result=(BigInt(v)*BigInt(multiplier)+BigInt(divisor/2|0))/BigInt(divisor);return safe(Number(result));}
type Driver={scenario:string;month:string;units:number;price:number;cogsBps:number;payroll:number;opex:number;dep:number;interest:number;taxBps:number;dso:number;dio:number;dpo:number;capex:number;financing:number};
export function rollingPlan(openingCSV:string,driverCSV:string){
 const openRows=rows(openingCSV,PLAN_OPENING_COLUMNS);if(openRows.length!==1)throw new InputError('Provide exactly one common opening financial position.');
 const o=openRows[0],openingMonth=month(o.opening_month),starting={cash:parseMoney(o.opening_cash_inr,'Opening cash',true),ar:parseMoney(o.opening_receivables_inr,'Opening receivables'),inventory:parseMoney(o.opening_inventory_inr,'Opening inventory'),ap:parseMoney(o.opening_payables_inr,'Opening payables')};
 const groups=new Map<string,Driver[]>(),seen=new Set<string>();
 for(const r of rows(driverCSV,PLAN_DRIVER_COLUMNS)){
  if(!['base','upside','downside'].includes(r.scenario))throw new InputError('Use base, upside or downside scenario labels.');
  month(r.month);const k=r.scenario+'|'+r.month;if(seen.has(k))throw new InputError('Duplicate scenario month.');seen.add(k);
  const data={scenario:r.scenario,month:r.month,units:whole(r.units,10000000,'Units'),price:parseMoney(r.unit_price_inr,'Unit price'),cogsBps:whole(r.cogs_bps,10000,'COGS basis points'),payroll:parseMoney(r.payroll_inr,'Payroll'),opex:parseMoney(r.other_opex_inr,'Other operating costs'),dep:parseMoney(r.depreciation_inr,'Depreciation'),interest:parseMoney(r.interest_inr,'Interest'),taxBps:whole(r.tax_bps,10000,'Tax basis points'),dso:whole(r.dso_days,365,'Receivable days'),dio:whole(r.dio_days,365,'Inventory days'),dpo:whole(r.dpo_days,365,'Payable days'),capex:parseMoney(r.capex_inr,'Capex'),financing:parseMoney(r.net_financing_inr,'Net financing',true)};
  const list=groups.get(r.scenario)??[];list.push(data);groups.set(r.scenario,list);
 }
 if(!groups.has('base'))throw new InputError('A base scenario is required.');
 const months=[...groups.get('base')!].sort((a,b)=>a.month.localeCompare(b.month)).map(x=>x.month);
 if(months.length<1||months.length>24||months.some((m,i)=>month(m)!==openingMonth+i+1))throw new InputError('Provide 1–24 consecutive forecast months beginning after the opening month.');
 for(const [scenario,list] of groups){list.sort((a,b)=>a.month.localeCompare(b.month));if(list.length!==months.length||list.some((r,i)=>r.month!==months[i]))throw new InputError('Scenario '+scenario+' must cover the same complete months as base.');}
 const projections=[];
 for(const [scenario,list] of groups){
  let {cash,ar,inventory,ap}=starting;
  const monthly=list.map(x=>{
   const revenue=safe(x.units*x.price),cogs=ratio(revenue,x.cogsBps,10000),gross=safe(revenue-cogs),ebitda=safe(gross-x.payroll-x.opex),ebit=safe(ebitda-x.dep),pretax=safe(ebit-x.interest),tax=ratio(Math.max(0,pretax),x.taxBps,10000),net=safe(pretax-tax),days=calendarDays(x.month);
   const endingAR=ratio(revenue,x.dso,days),endingInventory=ratio(cogs,x.dio,days),endingAP=ratio(cogs,x.dpo,days),workingCapitalDelta=safe((endingAR+endingInventory-endingAP)-(ar+inventory-ap));
   const operatingCash=safe(ebitda-x.interest-tax-workingCapitalDelta),cashMovement=safe(operatingCash-x.capex+x.financing),openingCash=cash;cash=safe(cash+cashMovement);ar=endingAR;inventory=endingInventory;ap=endingAP;
   return {...x,revenue,cogs,gross,ebitda,ebit,pretax,tax,net,endingAR,endingInventory,endingAP,workingCapitalDelta,operatingCash,cashMovement,openingCash,endingCash:cash};
  });
  const sum=(get:(r:typeof monthly[number])=>number)=>monthly.reduce((s,r)=>safe(s+get(r)),0);
  projections.push({scenario,monthly,revenue:sum(x=>x.revenue),ebitda:sum(x=>x.ebitda),net:sum(x=>x.net),operatingCash:sum(x=>x.operatingCash),endingCash:cash,minimumCash:Math.min(starting.cash,...monthly.map(x=>x.endingCash)),negativeMonths:monthly.filter(x=>x.endingCash<0).length});
 }
 return {openingMonth:o.opening_month,months,starting,scenarios:projections.sort((a,b)=>['base','upside','downside'].indexOf(a.scenario)-['base','upside','downside'].indexOf(b.scenario))};
}
