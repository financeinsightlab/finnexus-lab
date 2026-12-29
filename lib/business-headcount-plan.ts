import {InputError,parseCSV,parseMoney} from './business-intelligence';
export const HEADCOUNT_PLAN_COLUMNS=['scenario','department','month','opening_headcount','hires','exits','average_monthly_salary_inr','benefit_bps','other_payroll_inr'] as const;
const month=(s:string)=>{if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(s))throw new InputError('Use YYYY-MM months.');return Number(s.slice(0,4))*12+Number(s.slice(5,7))-1;};
const whole=(s:string,max:number,label:string)=>{if(!/^\d{1,7}$/.test(s)||Number(s)>max)throw new InputError(label+' must be a whole number from 0 to '+max+'.');return Number(s);};
const safe=(n:number)=>{if(!Number.isSafeInteger(n)||Math.abs(n)>100_000_000_000_000)throw new InputError('Payroll forecast exceeds precision limits.');return n;};
const round=(n:bigint,d:bigint)=>safe(Number((n+d/BigInt(2))/d));
export function headcountPlan(csv:string){
 const [h,...raw]=parseCSV(csv);if(new Set(h).size!==h.length||HEADCOUNT_PLAN_COLUMNS.some(k=>!h.includes(k)))throw new InputError('Use the headcount planning template.');
 if(!raw.length)throw new InputError('Supply at least one department-month.');
 const seen=new Set<string>();
 const rows=raw.map(row=>{if(row.length!==h.length)throw new InputError('Headcount row column mismatch.');
  const r=Object.fromEntries(HEADCOUNT_PLAN_COLUMNS.map(k=>[k,row[h.indexOf(k)]])),scenario=r.scenario,department=r.department,m=r.month;
  if(!['base','upside','downside'].includes(scenario)||!department||department.length>160)throw new InputError('Use base/upside/downside and a named department.');month(m);
  const key=JSON.stringify([scenario,department,m]);if(seen.has(key))throw new InputError('Duplicate scenario, department and month.');seen.add(key);
  const opening=whole(r.opening_headcount,1000000,'Opening headcount'),hires=whole(r.hires,1000000,'Hires'),exits=whole(r.exits,1000000,'Exits');
  const closing=opening+hires-exits;if(closing<0||closing>1000000)throw new InputError('Closing headcount outside supported range.');
  const salary=parseMoney(r.average_monthly_salary_inr,'Average monthly salary'),bp=whole(r.benefit_bps,10000,'Benefits basis points'),other=parseMoney(r.other_payroll_inr,'Other payroll');
  const avg=(opening+closing)/2,basePay=round(BigInt(salary)*BigInt(opening+closing),BigInt(2)),benefits=round(BigInt(basePay)*BigInt(bp),BigInt(10000)),payroll=safe(basePay+benefits+other);
  return {scenario,department,month:m,opening,hires,exits,closing,avg,salary,basePay,benefits,other,payroll};
 }).sort((a,b)=>a.scenario.localeCompare(b.scenario)||a.department.localeCompare(b.department)||a.month.localeCompare(b.month));
 const prev=new Map<string,typeof rows[number]>();
 for(const row of rows){const key=JSON.stringify([row.scenario,row.department]),prior=prev.get(key);if(prior&&(month(row.month)!==month(prior.month)+1||row.opening!==prior.closing))throw new InputError('Months must be consecutive and opening headcount must equal previous closing for '+row.department+'.');prev.set(key,row);}
 const coverage=new Map<string,Set<string>>();for(const row of rows){const set=coverage.get(row.scenario)??new Set<string>();set.add(JSON.stringify([row.department,row.month]));coverage.set(row.scenario,set);}
 const base=coverage.get('base');if(!base)throw new InputError('Provide a base scenario.');
 const baseRows=rows.filter(r=>r.scenario==='base'),baseDepartments=[...new Set(baseRows.map(r=>r.department))],basePeriods=[...new Set(baseRows.map(r=>r.month))].sort();
 if(basePeriods.length>24||baseDepartments.length>100||basePeriods.some((m,i)=>month(m)!==month(basePeriods[0])+i)||base.size!==baseDepartments.length*basePeriods.length)throw new InputError('Base must have complete matching consecutive monthly coverage across all departments (up to 24 months, 100 departments).');
 const starting=new Map(baseRows.filter(r=>r.month===basePeriods[0]).map(r=>[r.department,r.opening]));
 if(rows.some(r=>r.month===basePeriods[0]&&r.opening!==starting.get(r.department)))throw new InputError('Scenarios must share each department opening headcount.');
 for(const [scenario,coverageSet] of coverage)if(coverageSet.size!==base.size||[...base].some(k=>!coverageSet.has(k)))throw new InputError('Scenario '+scenario+' must have the same department-month coverage as base.');
 const totals=new Map<string,{scenario:string;month:string;opening:number;hires:number;exits:number;closing:number;payroll:number}>();
 for(const r of rows){const k=JSON.stringify([r.scenario,r.month]),t=totals.get(k)??{scenario:r.scenario,month:r.month,opening:0,hires:0,exits:0,closing:0,payroll:0};t.opening+=r.opening;t.hires+=r.hires;t.exits+=r.exits;t.closing+=r.closing;t.payroll=safe(t.payroll+r.payroll);totals.set(k,t);}
 const monthly=[...totals.values()].sort((a,b)=>a.scenario.localeCompare(b.scenario)||a.month.localeCompare(b.month)),baseMonths=monthly.filter(r=>r.scenario==='base');
 return {rows,monthly,basePayroll:baseMonths.reduce((s,r)=>safe(s+r.payroll),0),baseClosing:baseMonths.at(-1)!.closing,months:baseMonths.length};
}
