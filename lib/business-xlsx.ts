/** Minimal, bounded, read-only XLSX worksheet importer for this browser workspace.
 * No formulas execute, no macros, external relationships or network access. */
import {InputError,MAX_FILE_BYTES,MAX_ROWS} from './business-intelligence';
import type {LocalDataset} from './business-data-workbench';
const MAX_XML=8_000_000,MAX_SHEETS=8,MAX_COLS=120,MAX_TOTAL_CELLS=100_000;
const utf8=new TextDecoder('utf-8',{fatal:true});
type Entry={offset:number;method:number;compressed:number;size:number};
function fail(message:string):never {throw new InputError(message);}
function parseXML(text:string){if(/<!DOCTYPE|<!ENTITY/i.test(text))fail('External XML definitions not supported.');const d=new DOMParser().parseFromString(text,'application/xml');if(d.getElementsByTagName('parsererror').length)fail('Invalid workbook XML.');return d;}
const elements=(node:Document|Element,name:string)=>Array.from(node.getElementsByTagNameNS('*',name));
export function worksheetCellPosition(ref:string){const m=/^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(ref);if(!m)fail('Invalid worksheet cell reference.');let n=0;for(const c of m[1])n=n*26+c.charCodeAt(0)-64;const row=Number(m[2]);if(row>1048576||n>16384)fail('Worksheet cell reference is outside Excel bounds.');return {col:n-1,row};}
export function validateWorksheetRow(refs:readonly string[],declared:string|null,previous:number){
 const positions=refs.map(worksheetCellPosition),inferred=declared===null?(positions[0]?.row??previous+1):Number(declared);
 if((declared!==null&&!/^[1-9]\d{0,6}$/.test(declared))||!Number.isInteger(inferred)||inferred<=previous||inferred>1048576)fail('Duplicate, invalid or out-of-order worksheet row reference.');
 if(positions.some(p=>p.row!==inferred))fail('Worksheet cell reference does not match its row.');
 if(new Set(positions.map(p=>p.col)).size!==positions.length)fail('Duplicate worksheet cell reference. Correct the source workbook before import.');
 return {row:inferred,columns:positions.map(p=>p.col)};
}
function csvCell(v:string){return '"'+v.replace(/"/g,'""')+'"';}
function serialDate(value:string,date1904:boolean){const n=Number(value);if(!Number.isSafeInteger(n)||n<1||n>109575)fail('Unsupported Excel date serial.');if(!date1904&&n===60)fail('Excel serial 60 is not a real date.');const base=Date.UTC(date1904?1904:1899,date1904?0:11,date1904?1:31);return new Date(base+(n-(!date1904&&n>60?1:0))*86400000).toISOString().slice(0,10);}
export async function readBusinessXlsx(buffer:ArrayBuffer):Promise<{datasets:LocalDataset[];cachedFormulaCount:number}>{
  if(buffer.byteLength>MAX_FILE_BYTES||buffer.byteLength<22)fail('Choose a nonempty XLSX up to 2 MB.');
  const v=new DataView(buffer),u=new Uint8Array(buffer);let end=-1;
  for(let i=u.length-22;i>=Math.max(0,u.length-65557);i--){if(v.getUint32(i,true)===0x06054b50){end=i;break;}}
  if(end<0)fail('Not a supported XLSX ZIP workbook.');
  const count=v.getUint16(end+10,true),size=v.getUint32(end+12,true),start=v.getUint32(end+16,true);
  if(v.getUint16(end+4,true)!==0||v.getUint16(end+6,true)!==0||count>300||start+size>end)fail('Unsupported multi-part or oversized workbook.');
  let at=start;const files=new Map<string,Entry>();
  for(let i=0;i<count;i++){
    if(at+46>u.length||v.getUint32(at,true)!==0x02014b50)fail('Invalid XLSX directory.');
    const flags=v.getUint16(at+8,true),method=v.getUint16(at+10,true),compressed=v.getUint32(at+20,true),sz=v.getUint32(at+24,true),nl=v.getUint16(at+28,true),el=v.getUint16(at+30,true),cl=v.getUint16(at+32,true),offset=v.getUint32(at+42,true);
    if(at+46+nl+el+cl>u.length||(flags&1))fail('Encrypted or invalid workbook not supported.');
    const name=utf8.decode(u.slice(at+46,at+46+nl));
    if(name.includes('..')||name.startsWith('/')||files.has(name))fail('Invalid workbook file path.');
    if(/(^|\/)vbaProject\.bin$/i.test(name))fail('Macro-enabled workbooks are not supported. Save as a standard XLSX first.');
    files.set(name,{offset,method,compressed,size:sz});at+=46+nl+el+cl;
  }
  async function read(name:string):Promise<string>{
    const e=files.get(name);if(!e)fail('Missing workbook part: '+name);
    if(e.size>MAX_XML||e.offset+30>u.length||v.getUint32(e.offset,true)!==0x04034b50)fail('Workbook part invalid or too large.');
    const begin=e.offset+30+v.getUint16(e.offset+26,true)+v.getUint16(e.offset+28,true);
    if(begin+e.compressed>u.length)fail('Invalid workbook part size.');
    const bytes=buffer.slice(begin,begin+e.compressed);
    if(e.method===0){if(bytes.byteLength!==e.size)fail('Workbook size mismatch.');return utf8.decode(bytes);}
    if(e.method!==8)fail('Unsupported workbook compression.');
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));const reader=stream.getReader();let total=0;const chunks:Uint8Array[]=[];
    while(true){const item=await reader.read();if(item.done)break;total+=item.value.byteLength;if(total>MAX_XML||total>e.size){await reader.cancel();fail('Workbook exceeds safe decompression size.');}chunks.push(item.value);}
    if(total!==e.size)fail('Workbook decompression mismatch.');
    const joined=new Uint8Array(total);let pos=0;for(const ch of chunks){joined.set(ch,pos);pos+=ch.byteLength;}return utf8.decode(joined);
  }
  const workbook=parseXML(await read('xl/workbook.xml')),rels=parseXML(await read('xl/_rels/workbook.xml.rels'));
  const date1904=elements(workbook,'workbookPr')[0]?.getAttribute('date1904')==='1';
  const links=new Map(elements(rels,'Relationship').filter(x=>x.getAttribute('TargetMode')!=='External').map(x=>[x.getAttribute('Id'),x.getAttribute('Target')]));
  const shared=files.has('xl/sharedStrings.xml')?elements(parseXML(await read('xl/sharedStrings.xml')),'si').map(x=>elements(x,'t').map(t=>t.textContent??'').join('')):[];
  const sheets=elements(workbook,'sheet').filter(s=>!['hidden','veryHidden'].includes(s.getAttribute('state')??''));
  if(!sheets.length||sheets.length>MAX_SHEETS)fail('Workbook must contain 1–8 visible worksheets; split larger workbooks.');
  const datasets:LocalDataset[]=[];let cachedFormulaCount=0,totalCells=0;
  for(const sheet of sheets){
    const id=Array.from(sheet.attributes).find(a=>a.localName==='id')?.value, target=links.get(id??'');
    if(!target)fail('Worksheet link missing.');
    const path=target.startsWith('/')?target.slice(1):'xl/'+target;
    if(!/^xl\/worksheets\/[a-zA-Z0-9_.-]+\.xml$/.test(path))fail('Unsupported worksheet path.');
    const doc=parseXML(await read(path)),rows=elements(doc,'row');
    if(rows.length>MAX_ROWS+1)fail('Maximum 5,000 worksheet data rows.');
    const data:{col:number;value:string;numeric:boolean}[][]=[];
    let previousRow=0;
    for(const row of rows){
      const cells=elements(row,'c'),position=validateWorksheetRow(cells.map(c=>c.getAttribute('r')??''),row.getAttribute('r'),previousRow);previousRow=position.row;const result:{col:number;value:string;numeric:boolean}[]=[];
      for(const [index,cell] of cells.entries()){totalCells++;if(totalCells>MAX_TOTAL_CELLS)fail('Workbook exceeds 100,000 cells.');const col=position.columns[index];if(col>=MAX_COLS)fail('Maximum 120 columns.');
        const t=cell.getAttribute('t')??'n',raw=elements(cell,'v')[0]?.textContent??'',formula=elements(cell,'f').length>0;
        if(formula){cachedFormulaCount++;if(!raw)fail('Formula without cached values. Recalculate in Excel and save before importing.');}
        if(t==='e')fail('Workbook contains an Excel error cell. Fix formula errors before import.');
        let value=raw;if(t==='s'){const n=Number(raw);if(!/^\d+$/.test(raw)||n>=shared.length)fail('Invalid shared string index.');value=shared[n];}else if(t==='inlineStr')value=elements(cell,'t').map(x=>x.textContent??'').join('');
        else if(t==='b')value=raw==='1'?'TRUE':'FALSE';
        if(value.length>2000)fail('Worksheet cell text exceeds the import limit.');
        result.push({col,value,numeric:t==='n'&&!!raw});
      }
      if(result.some(c=>c.value.trim()))data.push(result);
    }
    if(!data.length)continue;
    const width=Math.max(...data.map(row=>Math.max(...row.map(c=>c.col))+1));
    const header=Array.from({length:width},(_,j)=>data[0].find(c=>c.col===j)?.value??'');
    if(header.some(x=>!x.trim()))fail('Each worksheet must begin with a complete header row; remove blank or title columns.');
    const dateCols=header.map(x=>/^(date|.*_date|as_of|snapshot_date|order_date|due_date|invoice_date)$/i.test(x.trim().replace(/[ -]+/g,'_')));
    const normalized=data.map((row,i)=>Array.from({length:width},(_,col)=>{const c=row.find(x=>x.col===col);if(!c)return '';return i>0&&dateCols[col]&&c.numeric?serialDate(c.value,date1904):c.value;}));
    const csv=normalized.map(r=>r.map(csvCell).join(',')).join('\r\n');
    if(csv.length>MAX_FILE_BYTES)fail('Worksheet export exceeds 2 MB.');
    datasets.push({name:sheet.getAttribute('name')??'worksheet',csv});
  }
  if(!datasets.length)fail('No nonempty visible worksheets.');
  return {datasets,cachedFormulaCount};
}
