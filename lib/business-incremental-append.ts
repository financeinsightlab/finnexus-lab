import {InputError,parseCSV,MAX_ROWS,MAX_FILE_BYTES} from './business-intelligence';
import {normalizeHeaders} from './business-data-workbench';
const cell=(x:string)=>'"'+x.replace(/"/g,'""')+'"';
export function incrementalAppend(baseCSV:string,extensionCSV:string,keys:readonly string[]){
 const base=normalizeHeaders(baseCSV),extra=normalizeHeaders(extensionCSV),[h,...old]=parseCSV(base.csv),[other,...incoming]=parseCSV(extra.csv);
 if(h.length!==other.length||h.some(c=>!other.includes(c)))throw new InputError('Both files need the same normalized column names; map columns first.');
 if(!keys.length||keys.length>3||new Set(keys).size!==keys.length||keys.some(k=>!h.includes(k)))throw new InputError('Choose one to three unique matching key columns.');
 const indexes=keys.map(k=>h.indexOf(k)),order=h.map(c=>other.indexOf(c)),fingerprint=(r:string[])=>JSON.stringify(r),keyFor=(r:string[])=>{const parts=indexes.map(i=>r[i]);if(parts.some(x=>!x.trim()))throw new InputError('Incremental key fields must not be blank.');return JSON.stringify(parts);};
 const present=new Map<string,string[]>(),seenIncoming=new Map<string,string[]>();
 for(const row of old){const k=keyFor(row);if(present.has(k))throw new InputError('Duplicate key in the existing dataset. Resolve before appending.');present.set(k,row);}
 const appended:string[][]=[],conflicts:{key:string;changedColumns:string[]}[]=[];let identical=0,repeatedIncoming=0;
 for(const unordered of incoming){const row=order.map(i=>unordered[i]),k=keyFor(row),previous=seenIncoming.get(k);
  if(previous){if(fingerprint(previous)!==fingerprint(row))throw new InputError('Conflicting repeated key within the incoming dataset. Resolve before appending.');repeatedIncoming++;continue;}
  seenIncoming.set(k,row);const original=present.get(k);if(!original){appended.push(row);continue;}if(fingerprint(row)===fingerprint(original)){identical++;continue;}
  conflicts.push({key:indexes.map(i=>row[i]).join(' | '),changedColumns:h.filter((_,i)=>row[i]!==original[i])});
 }
 if(old.length+appended.length>MAX_ROWS)throw new InputError('Combined dataset exceeds the 5,000-row limit. Split by explicit period.');
 const csv=[h,...old,...appended].map(r=>r.map(cell).join(',')).join('\r\n');if(new TextEncoder().encode(csv).byteLength>MAX_FILE_BYTES)throw new InputError('Combined dataset exceeds 2 MB. Split by explicit period.');
 return {csv,existing:old.length,incoming:incoming.length,newRows:appended.length,identical,repeatedIncoming,conflicts,rows:old.length+appended.length};
}
