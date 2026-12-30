/** Browser-only, read-only import of explicitly exported Tally closing balances.
 * No network calls, gateway discovery, TDL execution, or writes to Tally. */
import {InputError,MAX_FILE_BYTES,MAX_ROWS,parseMoney,toCSV} from './business-intelligence';
import {TRIAL_BALANCE_COLUMNS,trialBalanceReview} from './business-trial-balance';

export type TallyClosingRow={name:string;group:string;debit:number;credit:number};
function fail(message:string):never {throw new InputError(message);}
const direct=(node:Element,tag:string)=>Array.from(node.children).filter(x=>x.tagName===tag);
function one(node:Element,tag:string,optional=false){const items=direct(node,tag);if(items.length===1&&!items[0].children.length)return (items[0].textContent??'').trim();if(!items.length&&optional)return '';return fail('Missing, duplicate or nested '+tag+' field. Export explicit ledger closing balances.');}
function element(node:Element,tag:string){const items=direct(node,tag);if(items.length!==1)return fail('Missing or duplicate '+tag+' field.');return items[0];}
const moneySide=(value:string,label:string)=>parseMoney(value,label,true);
function ledgerName(s:string){if(!s||s.length>160||/[\x00-\x1f]/.test(s)||/^[=+\-@]/.test(s)||/^(?:grand total|total|subtotal|difference in opening balances)$/i.test(s))return fail('Use actual ledger names only (not totals, opening differences, formula-like names or blank rows).');return s;}
export function monthEnd(period:string){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||period<'1900-01'||period>'2099-12')return fail('Select the source closing month from 1900 to 2099.');
 const [y,m]=period.split('-').map(Number);
 return new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
}
export function decodeTallyExport(buffer:ArrayBuffer){
 if(!buffer.byteLength||buffer.byteLength>MAX_FILE_BYTES)return fail('Choose a nonempty Tally XML export up to 2 MB.');
 const bytes=new Uint8Array(buffer);
 const encoding=bytes[0]===0xff&&bytes[1]===0xfe||bytes[0]===0x3c&&bytes[1]===0?'utf-16le':bytes[0]===0xfe&&bytes[1]===0xff||bytes[0]===0&&bytes[1]===0x3c?'utf-16be':'utf-8';
 try{return new TextDecoder(encoding,{fatal:true}).decode(buffer);}catch{return fail('Use a valid UTF-8 or UTF-16 XML export.');}
}
/** Strictly recognizes a ledger collection or the vendor's ledger-wise Trial Balance report.
 * The latter has no group identifier: the caller must explicitly confirm ledger-wise mode. */
export function parseTallyClosingXML(xml:string):TallyClosingRow[]{
 if(!xml||new TextEncoder().encode(xml).length>MAX_FILE_BYTES||/<!DOCTYPE|<!ENTITY/i.test(xml)||xml.includes('\x00'))return fail('Invalid, oversized or externally defined XML. Export an ordinary Tally XML file; DTDs and entities are not supported.');
 const doc=new DOMParser().parseFromString(xml,'application/xml');
 if(doc.getElementsByTagName('parsererror').length||doc.documentElement.tagName!=='ENVELOPE')return fail('Invalid or unsupported Tally XML envelope.');
 if(['VOUCHER','IMPORTDATA','REQUESTDATA','LINEERROR','STATUS.LIST','TALLYREQUEST'].some(tag=>doc.getElementsByTagName(tag).length))return fail('This contains a request, error or transaction data rather than a supported closing balance export.');
 const root=doc.documentElement;
 const statuses=Array.from(root.getElementsByTagName('STATUS'));
 if(statuses.some(x=>x.textContent?.trim()!=='1'))return fail('Tally reported an unsuccessful export. Return to Tally and export again.');
 const ledgers=Array.from(root.getElementsByTagName('LEDGER'));
 const reportNames=direct(root,'DSPACCNAME');
 let rows:TallyClosingRow[];
 if(ledgers.length){
  if(reportNames.length||ledgers.length>MAX_ROWS)return fail('Use one ledger collection only, up to 5,000 ledger rows.');
  // No nested voucher or mixed/request structures. Only vendor export wrappers are accepted.
  rows=ledgers.map((ledger)=>{
   let at:Element|null=ledger.parentElement;
   while(at&&at!==root){if(!['TALLYMESSAGE','COLLECTION','DATA','BODY'].includes(at.tagName))return fail('Nested ledger records are not supported. Use a flat ledger closing-balance collection.');at=at.parentElement;}
   if(at!==root)return fail('Unsupported ledger export structure.');
   const attr=(ledger.getAttribute('NAME')??'').trim(),named=one(ledger,'NAME',true);
   if(attr&&named&&attr!==named)return fail('Conflicting ledger names in the source export.');
   const name=ledgerName(attr||named),group=one(ledger,'PARENT',true)||'Not supplied';
   const amount=moneySide(one(ledger,'CLOSINGBALANCE'),'Signed Tally closing balance');
   return {name,group,debit:Math.max(0,-amount),credit:Math.max(0,amount)};
  });
 }else if(reportNames.length){
  // Official report XML emits a repeating DSPACCNAME followed by DSPACCINFO.
  // Group subtotal XML is not distinguishable by these tags; user must select ledger-wise export.
  const parts=Array.from(root.children);
  if(parts.length!==reportNames.length*2||reportNames.length>MAX_ROWS+1)return fail('Use ledger-wise Trial Balance XML with paired account names and closing balances only; no grouping or summary rows.');
  rows=reportNames.map((nameNode,i)=>{
   const info=parts[i*2+1];
   if(parts[i*2]!==nameNode||info?.tagName!=='DSPACCINFO')return fail('Ledger name and balance rows do not match.');
   const label=one(nameNode,'DSPDISPNAME');
   const name=/^grand total$/i.test(label)&&i===reportNames.length-1?'Grand Total':ledgerName(label);
   const dr=one(element(info,'DSPCLDRAMT'),'DSPCLDRAMTA');
   const cr=one(element(info,'DSPCLCRAMT'),'DSPCLCRAMTA');
   // Tally uses blank for the unused side, negative for debit and positive for credit.
   const debit=dr?moneySide(dr,'Tally closing debit'):0,credit=cr?moneySide(cr,'Tally closing credit'):0;
   if(debit>0||credit<0)return fail('Unexpected Tally balance sign. Use unrounded base-currency amounts with native debit/credit signs.');
   return {name,group:'Not supplied',debit:-debit,credit};
  });
  if(rows.at(-1)?.name==='Grand Total'){
   const total=rows.pop()!;
   if(!rows.length||rows.reduce((sum,row)=>sum+row.debit,0)!==total.debit||rows.reduce((sum,row)=>sum+row.credit,0)!==total.credit)return fail('The final Grand Total does not match the supplied ledger closing balances. Use a complete ledger-wise export with no group subtotals.');
  }
 }else return fail('No supported closing-balance data found. Export ledger-wise Trial Balance XML, or a ledger collection with explicit CLOSINGBALANCE values (not opening balances or vouchers).');
 return rows;
}
export function prepareTallyClosingRows(rows:TallyClosingRow[],period:string){
 const asOf=monthEnd(period);
 if(!rows.length||rows.length>MAX_ROWS)return fail('Provide 1–5,000 actual ledger closing balances.');
 const values=rows.map(r=>{
  const name=ledgerName(r.name);
  const group=r.group.trim()||'Not supplied';
  if(group.length>160||/[\x00-\x1f]/.test(group)||/^[=+\-@]/.test(group))return fail('Group names must be plain text, at most 160 characters.');
  if([r.debit,r.credit].some(v=>!Number.isSafeInteger(v)||v<0||v>99_999_999_999)||r.debit>0&&r.credit>0)return fail('A closing balance must occupy only one side and have valid two-decimal INR precision.');
  return [period,name,group,'UNKNOWN',(r.debit/100).toFixed(2),(r.credit/100).toFixed(2)];
 });
 const csv=toCSV([[...TRIAL_BALANCE_COLUMNS],...values]);
 if(new TextEncoder().encode(csv).length>MAX_FILE_BYTES)return fail('The prepared ledger view exceeds 2 MB.');
 const report=trialBalanceReview(csv);
 return {csv,asOf,count:report.rows.length,debit:report.periods[0].debit,credit:report.periods[0].credit,difference:report.periods[0].difference};
}
export function prepareTallyXML(xml:string,period:string){return prepareTallyClosingRows(parseTallyClosingXML(xml),period);}
