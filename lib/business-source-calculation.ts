import {InputError,parseCSV,MAX_FILE_BYTES} from './business-intelligence';
import {normalizeHeaders} from './business-data-workbench';
export const calculationOperations=['add','subtract','multiply','divide'] as const;
export type CalculationOperation=typeof calculationOperations[number];
function decimal(v:string){const s=v.trim();if(!/^-?\d{1,10}(?:\.\d{1,4})?$/.test(s))return null;const n=Number(s);return Number.isFinite(n)?n:null;}
export function addCalculatedField(csv:string,fieldA:string,fieldB:string,operation:CalculationOperation,name:string){
 const norm=normalizeHeaders(csv),[header,...rows]=parseCSV(norm.csv),a=header.indexOf(fieldA),b=header.indexOf(fieldB);
 if(a<0||b<0)throw new InputError('Choose two valid numeric columns.');
 if(!calculationOperations.includes(operation))throw new InputError('Choose a supported arithmetic operation.');
 const column=name.trim().toLowerCase().replace(/[\s-]+/g,'_');
 if(!/^[a-z][a-z0-9_]{0,63}$/.test(column)||header.includes(column))throw new InputError('Use a unique column name beginning with a letter (up to 64 characters).');
 if(!rows.length)throw new InputError('Source needs data rows.');
 let invalid=0,zero=0,calculated=0;const cell=(v:string)=>'"'+v.replace(/"/g,'""')+'"';
 const mapped=rows.map(row=>{
  const x=decimal(row[a]),y=decimal(row[b]);let v:number|null=null;
  if(x===null||y===null)invalid++;
  else if(operation==='divide'&&y===0)zero++;
  else{v=operation==='add'?x+y:operation==='subtract'?x-y:operation==='multiply'?x*y:x/y;if(!Number.isFinite(v)||Math.abs(v)>1e12){invalid++;v=null;}else calculated++;}
  return [...row,v===null?'':String(Number(v.toFixed(4)))];
 });
 const next=[[...header,column],...mapped].map(row=>row.map(cell).join(',')).join('\r\n');
 if(new TextEncoder().encode(next).length>MAX_FILE_BYTES)throw new InputError('Prepared result exceeds 2 MB.');
 return {csv:next,column,rows:rows.length,calculated,invalid,zero};
}
