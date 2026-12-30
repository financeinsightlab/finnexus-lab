import {InputError,parseCSV,parseMoney} from './business-intelligence';
export const OWNERSHIP_PROFIT_COLUMNS=['period','entity','adjusted_profit_inr','parent_interest_pct'] as const;
export function ownershipProfitScenario(csv:string){
 const [header,...raw]=parseCSV(csv);if(new Set(header).size!==header.length||OWNERSHIP_PROFIT_COLUMNS.some(k=>!header.includes(k))||!raw.length)throw new InputError('Supply the prepared group ownership profit template and at least one row.');
 const seen=new Set<string>();const rows=raw.map(row=>{
  if(row.length!==header.length)throw new InputError('Ownership profit row has a wrong column count.');
  const get=(key:string)=>row[header.indexOf(key)].trim(),period=get('period'),entity=get('entity'),pct=get('parent_interest_pct');
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||!entity||entity.length>100||!/^\d{1,3}(?:\.\d{1,2})?$/.test(pct)||Number(pct)<0||Number(pct)>100)throw new InputError('Use YYYY-MM, an entity, and explicit effective parent interest from 0 to 100%.');
  const key=JSON.stringify([period,entity.toLowerCase()]);if(seen.has(key))throw new InputError('Duplicate period/entity profit row.');seen.add(key);
  const profit=parseMoney(get('adjusted_profit_inr'),'Prepared adjusted profit',true);if(Math.abs(profit)>Number.MAX_SAFE_INTEGER/5000)throw new InputError('Prepared profit exceeds safe precision.');
  const parentBps=Math.round(Number(pct)*100),nciBps=10000-parentBps;
  const magnitude=(BigInt(Math.abs(profit))*BigInt(nciBps)+BigInt(5000))/BigInt(10000),nci=Number(magnitude)*(profit<0?-1:1),parent=profit-nci;
  return {period,entity,profit,parentBps,nciBps,parent,nci};
 });
 const entities=[...new Set(rows.map(x=>x.entity.toLowerCase()))];const periods=new Map<string,{period:string;profit:number;parent:number;nci:number;entities:Set<string>}>();
 for(const row of rows){const g=periods.get(row.period)??{period:row.period,profit:0,parent:0,nci:0,entities:new Set()};g.profit+=row.profit;g.parent+=row.parent;g.nci+=row.nci;g.entities.add(row.entity.toLowerCase());if(![g.profit,g.parent,g.nci].every(Number.isSafeInteger))throw new InputError('Ownership totals exceed safe precision.');periods.set(row.period,g);}
 return {rows,periods:[...periods.values()].sort((a,b)=>a.period.localeCompare(b.period)).map(g=>({period:g.period,profit:g.profit,parent:g.parent,nci:g.nci,count:g.entities.size,missing:entities.filter(e=>!g.entities.has(e))}))};
}
