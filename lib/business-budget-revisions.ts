import {InputError,parseCSV,parseMoney} from './business-intelligence';
export const BUDGET_REVISIONS_COLUMNS=['plan_version','plan_month','department','category','kind','planned_amount_inr'] as const;
export function budgetRevisionReport(csv:string){
 const [header,...raw]=parseCSV(csv);if(new Set(header).size!==header.length||BUDGET_REVISIONS_COLUMNS.some(k=>!header.includes(k)))throw new InputError('Use the budget revision template.');
 const records=new Map<string,{month:string,department:string,category:string,kind:'revenue'|'expense',base:number|null,revised:number|null}>();
 for(const row of raw){if(row.length!==header.length)throw new InputError('Budget revision row has a wrong column count.');const read=(k:string)=>row[header.indexOf(k)].trim(),version=read('plan_version'),month=read('plan_month'),department=read('department'),category=read('category'),kind=read('kind');
  if(!['BASE','REVISED'].includes(version)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!department||!category||department.length>100||category.length>100||!(kind==='revenue'||kind==='expense'))throw new InputError('Use explicit BASE/REVISED version, month, department, category and revenue/expense kind.');
  const key=JSON.stringify([month,department.toLowerCase(),category.toLowerCase(),kind]),entry=records.get(key)??{month,department,category,kind,base:null,revised:null};const field=version==='BASE'?'base':'revised';if(entry[field]!==null)throw new InputError('Duplicate budget line for the same version.');entry[field]=parseMoney(read('planned_amount_inr'),'Planned amount');records.set(key,entry);
 }
 const lines=[...records.values()].map(r=>({...r,delta:r.base===null||r.revised===null?null:r.revised-r.base,resultChange:r.base===null||r.revised===null?null:(r.kind==='revenue'?1:-1)*(r.revised-r.base),coverage:r.base===null?'Revised only':r.revised===null?'Base only':'Matched'})).sort((a,b)=>a.month.localeCompare(b.month)||a.department.localeCompare(b.department)||a.category.localeCompare(b.category));
 const months=new Map<string,{month:string,baseNet:number,revisedNet:number,matched:number,missing:number}>();
 for(const r of lines){const m=months.get(r.month)??{month:r.month,baseNet:0,revisedNet:0,matched:0,missing:0};if(r.base===null||r.revised===null)m.missing++;else{const sign=r.kind==='revenue'?1:-1;m.baseNet+=sign*r.base;m.revisedNet+=sign*r.revised;m.matched++;}months.set(r.month,m);}
 const rollup=[...months.values()].map(m=>({...m,delta:m.revisedNet-m.baseNet}));
 const totals=rollup.reduce((a,m)=>({baseNet:a.baseNet+m.baseNet,revisedNet:a.revisedNet+m.revisedNet,delta:a.delta+m.delta,matched:a.matched+m.matched,missing:a.missing+m.missing}),{baseNet:0,revisedNet:0,delta:0,matched:0,missing:0});
 return {lines,rollup,totals};
}