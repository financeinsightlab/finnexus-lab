import {InputError,parseCSV,parseMoney} from './business-intelligence';
import {rollingPlan} from './business-rolling-plan';
export const PLAN_BALANCE_OPENING_COLUMNS=['balance_opening_month','opening_net_ppe_inr','opening_debt_inr','opening_equity_inr'] as const;
export const PLAN_FINANCING_SPLIT_COLUMNS=['scenario','month','net_debt_inr','net_equity_inr'] as const;
function records(csv:string,required:readonly string[]){const [header,...rows]=parseCSV(csv);if(new Set(header).size!==header.length||required.some(x=>!header.includes(x)))throw new InputError('Missing balance-plan headers. Use the template.');return rows.map(row=>{if(row.length!==header.length)throw new InputError('Balance-plan column count mismatch.');return Object.fromEntries(required.map(x=>[x,row[header.indexOf(x)]]));});}
function safe(n:number){if(!Number.isSafeInteger(n)||Math.abs(n)>100_000_000_000_000)throw new InputError('Projected balance exceeds calculation limits.');return n;}
export function integratedPlanBalance(opening:string,drivers:string,balance:string,finance:string){
 const plan=rollingPlan(opening,drivers),bs=records(balance,PLAN_BALANCE_OPENING_COLUMNS);
 if(bs.length!==1||bs[0].balance_opening_month!==plan.openingMonth)throw new InputError('One opening balance sheet is required, for the same opening month.');
 const o=bs[0],openingPPE=parseMoney(o.opening_net_ppe_inr,'Opening net PPE'),openingDebt=parseMoney(o.opening_debt_inr,'Opening debt'),openingEquity=parseMoney(o.opening_equity_inr,'Opening equity',true);
 const startBalance=safe(plan.starting.cash+plan.starting.ar+plan.starting.inventory+openingPPE-plan.starting.ap-openingDebt-openingEquity);
 if(startBalance!==0)throw new InputError('Opening assets do not equal liabilities and equity. Correct supplied balances before forecasting.');
 const financing=new Map<string,{debt:number;equity:number}>();
 for(const r of records(finance,PLAN_FINANCING_SPLIT_COLUMNS)){const key=r.scenario+'|'+r.month;if(financing.has(key))throw new InputError('Duplicate scenario/month financing split.');financing.set(key,{debt:parseMoney(r.net_debt_inr,'Net debt',true),equity:parseMoney(r.net_equity_inr,'Net equity',true)});}
 const required=plan.scenarios.flatMap(s=>s.monthly.map(m=>s.scenario+'|'+m.month));if(financing.size!==required.length||required.some(k=>!financing.has(k)))throw new InputError('Supply exactly one net debt/equity split for every scenario month.');
 const scenarios=plan.scenarios.map(s=>{
  let ppe=openingPPE,debt=openingDebt,equity=openingEquity;
  const months=s.monthly.map(m=>{
   const split=financing.get(s.scenario+'|'+m.month)!;
   if(safe(split.debt+split.equity)!==m.financing)throw new InputError('Net debt plus net equity must equal net financing for '+s.scenario+' '+m.month+'.');
   ppe=safe(ppe+m.capex-m.dep);debt=safe(debt+split.debt);equity=safe(equity+m.net+split.equity);
   if(ppe<0||debt<0)throw new InputError('Projected net PPE or debt cannot be negative. Check depreciation or repayment for '+m.month+'.');
   const assets=safe(m.endingCash+m.endingAR+m.endingInventory+ppe),liabEquity=safe(m.endingAP+debt+equity),difference=safe(assets-liabEquity);
   if(difference!==0)throw new InputError('Projected balance check failed; inspect source assumptions.');
   return {scenario:s.scenario,month:m.month,cash:m.endingCash,ar:m.endingAR,inventory:m.endingInventory,ppe,ap:m.endingAP,debt,equity,assets,liabEquity,difference,net:m.net,operatingCash:m.operatingCash,capex:m.capex,netDebt:split.debt,netEquity:split.equity};
  });
  return {scenario:s.scenario,months,ending:months.at(-1)!,fundingGapMonths:months.filter(x=>x.cash<0).length};
 });
 return {scenarios,openingBalance:startBalance,monthCount:plan.months.length};
}
