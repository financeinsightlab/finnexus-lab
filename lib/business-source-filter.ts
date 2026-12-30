import {InputError,parseCSV,MAX_FILE_BYTES} from './business-intelligence';
import {normalizeHeaders} from './business-data-workbench';
export type FilterMode='equals'|'contains'|'blank'|'not-blank'|'number-gte'|'number-lte'|'date-gte'|'date-lte';
export type SourceFilterRule={column:string;mode:FilterMode;value:string};
const modes:FilterMode[]=['equals','contains','blank','not-blank','number-gte','number-lte','date-gte','date-lte'];
const number=(raw:string)=>/^-?\d{1,12}(?:\.\d{1,6})?$/.test(raw)&&Number.isFinite(Number(raw))?Number(raw):null;
const date=(raw:string)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(raw))return null;const d=Date.parse(raw+'T00:00:00Z');return Number.isFinite(d)&&new Date(d).toISOString().slice(0,10)===raw?d:null};
export function filterSource(csv:string,rules:SourceFilterRule[]){
 const normalized=normalizeHeaders(csv),[header,...rows]=parseCSV(normalized.csv);if(!rows.length||rules.length<1||rules.length>3)throw new InputError('Choose one to three filters and a file with records.');
 const prepared=rules.map(rule=>{
  const idx=header.indexOf(rule.column),value=rule.value.trim();if(idx<0||!modes.includes(rule.mode)||value.length>160)throw new InputError('Choose a valid existing filter column and a value up to 160 characters.');
  const target=rule.mode.startsWith('number-')?number(value):rule.mode.startsWith('date-')?date(value):null;
  if((rule.mode.startsWith('number-')||rule.mode.startsWith('date-'))&&target===null)throw new InputError('Use a valid plain numeric value or exact YYYY-MM-DD filter date.');
  if((rule.mode==='equals'||rule.mode==='contains')&&!value)throw new InputError('Enter text or select the blank filter explicitly.');
  return {...rule,idx,value,target};
 });
 let excluded=0,notComparable=0;const out:string[][]=[header];
 for(const row of rows){
  let passed=true,invalid=false;
  for(const r of prepared){const raw=row[r.idx].trim();let ok=false;
   if(r.mode==='blank')ok=!raw;else if(r.mode==='not-blank')ok=!!raw;else if(r.mode==='equals')ok=raw===r.value;else if(r.mode==='contains')ok=raw.includes(r.value);
   else {const actual=r.mode.startsWith('number-')?number(raw):date(raw);if(actual===null||r.target===null){invalid=true;continue;}ok=r.mode.endsWith('gte')?actual>=r.target:actual<=r.target;}
   if(!ok)passed=false;
  }
  if(invalid){notComparable++;continue;}if(passed)out.push(row);else excluded++;
 }
 const cell=(x:string)=>'"'+x.replace(/"/g,'""')+'"';const result=out.map(r=>r.map(cell).join(',')).join('\r\n');
 if(new TextEncoder().encode(result).length>MAX_FILE_BYTES)throw new InputError('Filtered result exceeds the local 2 MB limit.');
 return {csv:result,sourceRows:rows.length,rows:out.length-1,excluded,notComparable};
}
