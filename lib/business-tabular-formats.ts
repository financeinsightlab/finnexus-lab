import {InputError,MAX_FILE_BYTES,MAX_ROWS} from './business-intelligence';
export type TabularFormat='tsv'|'json';
const WIDTH=120,CELL=2000;
const encode=(s:string)=>new TextEncoder().encode(s).length;
function asCSV(rows:string[][]){
 if(rows.length<2||rows.length>MAX_ROWS+1)throw new InputError('Provide 1-5,000 tabular data rows.');
 const header=rows[0],normalized=header.map(s=>s.trim().toLowerCase().replace(/[\s-]+/g,'_'));
 if(header.length<1||header.length>WIDTH||normalized.some(x=>!x)||new Set(normalized).size!==normalized.length||rows.some(r=>r.length!==header.length||r.some(c=>c.length>CELL||c.includes('\x00'))))throw new InputError('Use unique nonblank headers, at most 120 columns, 2,000 characters per cell and consistent column counts.');
 const csv=rows.map(r=>r.map(c=>'"'+c.replace(/"/g,'""')+'"').join(',')).join('\r\n');
 if(encode(csv)>MAX_FILE_BYTES)throw new InputError('The normalized tabular view exceeds 2 MB.');
 return csv;
}
/** Deliberately strict TSV: quoted tabs/newlines are preserved and original file is untouched. */
function tsvRows(text:string){
 let row:string[]=[],value='',quoted=false,closed=false;const rows:string[][]=[];
 const push=()=>{if(value.length>CELL)throw new InputError('A TSV cell is too long.');row.push(value);value='';closed=false;if(row.length>WIDTH)throw new InputError('TSV has too many columns.');};
 const finish=()=>{push();if(row.some(c=>c.trim()!==''))rows.push(row);else if(row.length>1)throw new InputError('An explicitly empty TSV record is ambiguous.');row=[];if(rows.length>MAX_ROWS+1)throw new InputError('At most 5,000 data rows are supported.');};
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}else value+=c;continue;}
  if(c==='\t')push();else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;finish();}
  else if(c==='"'&&!value&&!closed)quoted=true;else{if(c==='"'||closed)throw new InputError('Unexpected text outside a quoted TSV value.');value+=c;}
 }
 if(quoted)throw new InputError('Unclosed TSV quote.');if(value||closed||row.length)finish();return rows;
}
/** Accept only a flat JSON array of objects and retain number tokens as text.
 * Duplicate keys are rejected rather than silently overwritten by JSON.parse. */
function jsonRows(text:string){
 let at=0;const skip=()=>{while(at<text.length&&/[ \t\r\n]/.test(text[at]))at++;};
 const fail=()=>{throw new InputError('JSON must be a flat array of objects with unique field names and scalar values; flatten nested arrays/objects first.');};
 const take=(c:string)=>{skip();if(text[at]!==c)fail();at++;};
 const readString=()=>{skip();if(text[at]!=='"')fail();const start=at++;while(at<text.length){const c=text[at++];if(c==='\\'){if(at>=text.length)fail();at++;continue;}if(c==='"'){let value:string;try{value=JSON.parse(text.slice(start,at));}catch{return fail();}if(value.length>CELL||value.includes('\x00'))throw new InputError('JSON value exceeds the text limit or contains a null byte.');return value;}}return fail();};
 const number=/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
 const readScalar=():string=>{skip();if(text[at]==='"')return readString();for(const literal of ['null','true','false'])if(text.startsWith(literal,at)){at+=literal.length;return literal==='null'?'':literal;}number.lastIndex=at;const m=number.exec(text);if(!m) return fail();at=number.lastIndex;if(m[0].length>CELL)throw new InputError('JSON number token is too long.');return m[0];};
 const headers=new Set<string>(),records:Map<string,string>[]=[];
 take('[');skip();if(text[at]===']')fail();
 for(;;){take('{');const record=new Map<string,string>();skip();if(text[at]==='}')fail();
  for(;;){const key=readString();if(!key.trim()||record.has(key))throw new InputError('JSON contains a duplicate or blank field name.');take(':');record.set(key,readScalar());headers.add(key);if(headers.size>WIDTH)throw new InputError('JSON has too many columns.');
   skip();if(text[at]==='}') {at++;break;}take(',');}
  if(![...record.values()].some(x=>x.trim()!==''))throw new InputError('An explicitly empty JSON record is ambiguous.');
  records.push(record);if(records.length>MAX_ROWS)throw new InputError('At most 5,000 data rows are supported.');
  skip();if(text[at]===']'){at++;break;}take(',');}
 skip();if(at!==text.length)fail();const h=[...headers];return [h,...records.map(r=>h.map(k=>r.get(k)??''))];
}
export function tabularToCSV(source:string,format:TabularFormat){
 if(!source||encode(source)>MAX_FILE_BYTES||source.includes('\x00'))throw new InputError('Choose a nonempty UTF-8 source no larger than 2 MB.');
 const text=source.replace(/^\uFEFF/,'');
 return asCSV(format==='tsv'?tsvRows(text):jsonRows(text));
}
