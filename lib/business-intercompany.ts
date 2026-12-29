import {InputError,parseCSV,parseMoney} from './business-intelligence';
export const INTERCOMPANY_COLUMNS=['period','pair_id','entity','counterparty','account','side','currency','amount','fx_to_inr'] as const;
type Side='RECEIVABLE'|'PAYABLE'|'REVENUE'|'EXPENSE';
const sides:Side[]=['RECEIVABLE','PAYABLE','REVENUE','EXPENSE'];
const opposite:Record<Side,Side>={RECEIVABLE:'PAYABLE',PAYABLE:'RECEIVABLE',REVENUE:'EXPENSE',EXPENSE:'REVENUE'};
const required=(s:string)=>{if(!s||s.length>160)throw new InputError('Pair, entity, counterparty and account references must be present (max 160 characters).');return s;};
export function reconcileIntercompany(csv:string){
 const [h,...rows]=parseCSV(csv);if(new Set(h).size!==h.length||INTERCOMPANY_COLUMNS.some(k=>!h.includes(k)))throw new InputError('Use the intercompany reconciliation template.');
 if(!rows.length)throw new InputError('Provide at least one source row.');
 const groups=new Map<string,{period:string;id:string;rows:{entity:string;counterparty:string;account:string;side:Side;currency:string;amount:number;converted:number;rate:number}[]}>();
 for(const row of rows){
  if(row.length!==h.length)throw new InputError('Intercompany row column count mismatch.');
  const r=Object.fromEntries(INTERCOMPANY_COLUMNS.map(k=>[k,row[h.indexOf(k)]])),period=r.period,id=required(r.pair_id),entity=required(r.entity),counterparty=required(r.counterparty),account=required(r.account),side=r.side as Side,code=r.currency;
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||!sides.includes(side)||! /^[A-Z]{3}$/.test(code))throw new InputError('Use YYYY-MM, a supported side, and source currency code.');
  if(entity===counterparty)throw new InputError('Intercompany entities must be different.');
  if(!/^\d{1,6}(?:\.\d{1,6})?$/.test(r.fx_to_inr)||Number(r.fx_to_inr)<=0||(code==='INR'&&Number(r.fx_to_inr)!==1))throw new InputError('Supply the explicit positive conversion rate; INR uses 1.');
  const amount=parseMoney(r.amount,'Intercompany amount'),rate=Number(r.fx_to_inr),converted=Math.round(amount*rate);
  if(!Number.isSafeInteger(converted)||converted>Number.MAX_SAFE_INTEGER/5000)throw new InputError('Translated amount exceeds safe precision.');
  const k=JSON.stringify([period,id]),g=groups.get(k)??{period,id,rows:[]};g.rows.push({entity,counterparty,account,side,currency:code,amount,converted,rate});groups.set(k,g);
 }
 const pairs=[...groups.values()].map(g=>{
  const [a,b]=g.rows;let status='Multiple lines — manual reconciliation',difference:number|null=null,elimination:number|null=null;
  if(g.rows.length===1)status='Counterparty missing';
  else if(g.rows.length===2){
   if(a.entity!==b.counterparty||a.counterparty!==b.entity||opposite[a.side]!==b.side)status='Entity or side mismatch';
   else{difference=Math.abs(a.converted-b.converted);if(difference===0){status='Matched — review elimination';elimination=a.converted;}else status='Translated INR amounts differ';}
  }
  return {...g,status,difference,elimination};
 });
 const matched=pairs.filter(x=>x.elimination!==null),exceptions=pairs.length-matched.length,total=matched.reduce((s,x)=>s+(x.elimination??0),0);
 if(!Number.isSafeInteger(total))throw new InputError('Elimination total exceeds safe precision.');
 return {pairs,matched:matched.length,exceptions,total};
}
