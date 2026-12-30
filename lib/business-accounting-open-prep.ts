import {InputError,parseCSV,MAX_FILE_BYTES,parseMoney} from './business-intelligence';
import {normalizeHeaders} from './business-data-workbench';
import {openItemSnapshot,OPEN_RECEIVABLE_COLUMNS,OPEN_PAYABLE_COLUMNS} from './business-consolidation';
export type AccountingDateFormat='iso'|'dmy'|'mdy';
export type AccountingOpenOptions={kind:'receivable'|'payable';asOf:string;format:AccountingDateFormat;documentId:string;counterparty:string;documentDate:string;dueDate:string;openAmount:string;currencyColumn:string;fixedCurrency:string};
function toISO(raw:string,format:AccountingDateFormat){
 let iso=raw;if(format!=='iso'){const m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);if(!m)throw new InputError('Date does not match the selected source date format.');const day=format==='dmy'?m[1]:m[2],month=format==='dmy'?m[2]:m[1];iso=m[3]+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0');}
 const timestamp=Date.parse(iso+'T00:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(iso)||!Number.isFinite(timestamp)||new Date(timestamp).toISOString().slice(0,10)!==iso)throw new InputError('Invalid source calendar date.');return iso;
}
export function prepareAccountingOpenItems(csv:string,options:AccountingOpenOptions){
 const normalized=normalizeHeaders(csv),[header,...rows]=parseCSV(normalized.csv);if(!rows.length||!['receivable','payable'].includes(options.kind)||!['iso','dmy','mdy'].includes(options.format))throw new InputError('Provide a detail export with one row per open document and a valid date format.');
 const snapshot=toISO(options.asOf,'iso'),columns=[options.documentId,options.counterparty,options.documentDate,options.dueDate,options.openAmount,...(options.currencyColumn?[options.currencyColumn]:[])];
 if(columns.some(k=>!header.includes(k))||new Set(columns).size!==columns.length)throw new InputError('Map each required field to a distinct existing source column.');
 if(!options.currencyColumn&&!/^[A-Z]{3}$/.test(options.fixedCurrency))throw new InputError('Select a currency column or explicitly enter a three-letter currency.');
 const idx=columns.map(k=>header.indexOf(k)),cell=(v:string)=>'"'+v.replace(/"/g,'""')+'"';
 const result=rows.map((row,i)=>{
  try{const [id,party,doc,due,amount,code]=idx.map(n=>row[n]),currency=options.currencyColumn?code.toUpperCase():options.fixedCurrency;
   if(!id||!party||id.length>160||party.length>160||! /^[A-Z]{3}$/.test(currency))throw new InputError('Document, counterparty reference and source currency are required.');
   const value=parseMoney(amount,'Source open balance');
   return [id,party,toISO(doc,options.format),toISO(due,options.format),(value/100).toFixed(2),currency,snapshot].map(cell).join(',');
  }catch(e){throw new InputError('Source record '+(i+1)+': '+(e instanceof Error?e.message:'Invalid source row.'));}
 });
 const prepared=[(options.kind==='receivable'?OPEN_RECEIVABLE_COLUMNS:OPEN_PAYABLE_COLUMNS).join(','),...result].join('\r\n');
 if(new TextEncoder().encode(prepared).length>MAX_FILE_BYTES)throw new InputError('Prepared open item snapshot exceeds 2 MB.');
 // Reuse the actual reporting validation (duplicate keys, dates, snapshot, amounts).
 const report=openItemSnapshot(prepared,snapshot,options.kind);
 return {csv:prepared,sourceRows:rows.length,openRows:report.rows.length,currencies:report.currencies.map(g=>g.currency),asOf:snapshot};
}
