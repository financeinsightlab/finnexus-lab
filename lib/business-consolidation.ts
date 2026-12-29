import {InputError,parseCSV,parseMoney,money} from './business-intelligence';
const DAY=86_400_000;
const validDate=(s:string)=>{const d=Date.parse(s);if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==s)throw new InputError('Use exact YYYY-MM-DD dates.');return d;};
export const OPEN_RECEIVABLE_COLUMNS=['receivable_id','counterparty','document_date','due_date','open_amount','currency','snapshot_date'] as const;
export const OPEN_PAYABLE_COLUMNS=['payable_id','counterparty','document_date','due_date','open_amount','currency','snapshot_date'] as const;
export const CONSOLIDATION_COLUMNS=['entity','period','account','section','currency','amount','fx_to_inr','elimination_inr'] as const;
function records(csv:string,required:readonly string[]){const [h,...rows]=parseCSV(csv);if(new Set(h).size!==h.length||required.some(k=>!h.includes(k)))throw new InputError('Missing required headers: '+required.filter(k=>!h.includes(k)).join(', '));if(!rows.length)throw new InputError('Provide records.');return rows.map(r=>{if(r.length!==h.length)throw new InputError('Column count mismatch.');return Object.fromEntries(required.map(k=>[k,r[h.indexOf(k)]]));});}
const currency=(s:string)=>{const c=s.toUpperCase();if(!/^[A-Z]{3}$/.test(c))throw new InputError('Use a 3-letter source currency code.');return c;};
const name=(s:string)=>{if(!s||s.length>160)throw new InputError('Required text or identifier missing or too long.');return s;};
export function nativeMoney(amount:number,code:string){try{return new Intl.NumberFormat('en',{style:'currency',currency:code,maximumFractionDigits:2,minimumFractionDigits:2}).format(amount/100);}catch{return code+' '+(amount/100).toFixed(2);}}
/** Source balance only. Credits, write-offs or other adjustments are not mislabeled as payments. */
export function openItemSnapshot(csv:string,asOf:string,kind:'receivable'|'payable'){
 const columns=kind==='receivable'?OPEN_RECEIVABLE_COLUMNS:OPEN_PAYABLE_COLUMNS;
 const at=validDate(asOf),seen=new Set<string>();const rows=records(csv,columns).map(r=>{
  const id=name(r[columns[0]]),counterparty=name(r.counterparty),date=r.document_date,due=r.due_date,code=currency(r.currency);
  const d=validDate(date),u=validDate(due);if(r.snapshot_date!==asOf||d>at||u<d)throw new InputError('Every row must be from the selected as-of snapshot; document and due dates must be valid.');
  const key=JSON.stringify([code,id.toLowerCase()]);if(seen.has(key))throw new InputError('Duplicate open item.');seen.add(key);
  const open=parseMoney(r.open_amount,'Open amount'),age=Math.max(0,Math.floor((at-u)/DAY));return {id,counterparty,date,due,currency:code,open,age,bucket:age===0?'Not due':age<=30?'1–30':age<=60?'31–60':age<=90?'61–90':'90+'};
 }).filter(r=>r.open>0).sort((a,b)=>a.currency.localeCompare(b.currency)||b.age-a.age||b.open-a.open);
 const byCurrency=new Map<string,{currency:string;open:number;overdue:number;due30:number;count:number}>();
 for(const r of rows){const g=byCurrency.get(r.currency)??{currency:r.currency,open:0,overdue:0,due30:0,count:0};g.open+=r.open;if(r.age>0)g.overdue+=r.open;else if(validDate(r.due)-at<=30*DAY)g.due30+=r.open;g.count++;byCurrency.set(r.currency,g);}
 return {rows,currencies:[...byCurrency.values()]};
}
/** Explicit currency translation; retain each entity and separate supplied eliminations. */
export function consolidatedBalances(csv:string){
 const seen=new Set<string>();const kinds=new Set(['revenue','cogs','operating_expense','other_income','interest','tax','assets','liabilities','equity']);
 const rows=records(csv,CONSOLIDATION_COLUMNS).map(r=>{
  const entity=name(r.entity),account=name(r.account),period=r.period,section=r.section.toLowerCase(),code=currency(r.currency);
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||!kinds.has(section))throw new InputError('Use YYYY-MM and supported account section.');
  const key=JSON.stringify([entity.toLowerCase(),period,account.toLowerCase(),section,code]);if(seen.has(key))throw new InputError('Duplicate entity/period/account/currency.');seen.add(key);
  if(!/^\d{1,6}(?:\.\d{1,6})?$/.test(r.fx_to_inr)||Number(r.fx_to_inr)<=0||(code==='INR'&&Number(r.fx_to_inr)!==1))throw new InputError('Supply a positive explicit INR conversion rate; INR uses 1.');
  const amount=parseMoney(r.amount,'Source amount',section==='equity'||section==='other_income'),elimination=parseMoney(r.elimination_inr,'Elimination adjustment',true),rate=Number(r.fx_to_inr),converted=Math.round(amount*rate);
  if(!Number.isSafeInteger(converted)||Math.abs(converted)>Number.MAX_SAFE_INTEGER/5000)throw new InputError('Converted value exceeds precision limit.');
  const net=converted+elimination;if(!Number.isSafeInteger(net)||Math.abs(net)>Number.MAX_SAFE_INTEGER/5000)throw new InputError('Adjusted value exceeds precision limit.');
  return {entity,period,account,section,currency:code,amount,rate,converted,elimination,net};
 });
 const grouped=new Map<string,Map<string,number>>(),coverage=new Map<string,Set<string>>(),entities=[...new Set(rows.map(r=>r.entity))];
 for(const r of rows){const group=grouped.get(r.period)??new Map<string,number>();group.set(r.section,(group.get(r.section)??0)+r.net);grouped.set(r.period,group);const key=JSON.stringify([r.period,r.entity]),c=coverage.get(key)??new Set<string>();c.add(r.section);coverage.set(key,c);}
 const periods=[...grouped].sort((a,b)=>a[0].localeCompare(b[0])).map(([period,g])=>{
 const covered=(section:string)=>entities.every(e=>coverage.get(JSON.stringify([period,e]))?.has(section));
 const get=(s:string)=>covered(s)?g.get(s):undefined;const revenue=get('revenue'),cost=get('cogs'),op=get('operating_expense'),other=get('other_income'),interest=get('interest'),tax=get('tax'),assets=get('assets'),liab=get('liabilities'),equity=get('equity');
 const gross=revenue!==undefined&&cost!==undefined?revenue-cost:null,operating=gross!==null&&op!==undefined?gross-op:null,net=operating!==null&&other!==undefined&&interest!==undefined&&tax!==undefined?operating+other-interest-tax:null,balance=assets!==undefined&&liab!==undefined&&equity!==undefined?assets-liab-equity:null;
 return {period,gross,operating,net,balance,missing:entities.flatMap(entity=>[...kinds].filter(k=>!coverage.get(JSON.stringify([period,entity]))?.has(k)).map(k=>entity+': '+k))};
 });
 return {rows,periods,entities,adjusted:rows.filter(r=>r.elimination!==0).length};
}
export function amountLabel(v:number|null){return v===null?'Missing inputs':money(v);}
