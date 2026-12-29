import {InputError,parseCSV,MAX_FILE_BYTES} from './business-intelligence';
import {normalizeHeaders} from './business-data-workbench';
export type JoinResult={csv:string;rows:number;matched:number;unmatched:number;addedColumns:string[]};
export function leftJoinSources(leftCsv:string,rightCsv:string,leftKey:string,rightKey:string,selectedFields:string[]):JoinResult{
 const left=normalizeHeaders(leftCsv),right=normalizeHeaders(rightCsv);
 const [lh,...lr]=parseCSV(left.csv),[rh,...rr]=parseCSV(right.csv);
 const li=lh.indexOf(leftKey),ri=rh.indexOf(rightKey);
 if(li<0||ri<0)throw new InputError('Choose a valid key from both datasets.');
 if(!lr.length||!rr.length)throw new InputError('Both datasets need data rows.');
 if(!selectedFields.length||selectedFields.length>32||new Set(selectedFields).size!==selectedFields.length)throw new InputError('Choose 1 to 32 unique lookup columns.');
 if(selectedFields.some(x=>x===rightKey||!rh.includes(x)))throw new InputError('Choose existing non-key lookup fields.');
 const addedColumns=selectedFields.map(k=>lh.includes(k)?'lookup_'+k:k);
 if(new Set([...lh,...addedColumns]).size!==lh.length+addedColumns.length)throw new InputError('Lookup column names collide even with the lookup_ prefix. Rename the source columns before joining.');
 const indices=selectedFields.map(k=>rh.indexOf(k)),lookup=new Map<string,string[]>();
 for(const row of rr){const key=row[ri];if(!key)throw new InputError('Blank lookup key. Resolve it before joining.');if(lookup.has(key))throw new InputError('Lookup keys must be unique; duplicate keys would multiply records.');lookup.set(key,row);}
 let matched=0;
 const cell=(x:string)=>'"'+x.replace(/"/g,'""')+'"';
 const output=[lh.concat(addedColumns).map(cell).join(',')];
 let bytes=0;
 const encoder=new TextEncoder();
 for(const row of lr){const match=row[li]?lookup.get(row[li]):undefined;if(match)matched++;const line=row.concat(indices.map(i=>match?match[i]:'')).map(cell).join(',');bytes+=encoder.encode(line).length+2;if(bytes>MAX_FILE_BYTES)throw new InputError('Joined result exceeds 2 MB; reduce the selected columns or source rows.');output.push(line);}
 const csv=output.join('\r\n');if(encoder.encode(csv).length>MAX_FILE_BYTES)throw new InputError('Joined result exceeds 2 MB.');
 return {csv,rows:lr.length,matched,unmatched:lr.length-matched,addedColumns};
}
