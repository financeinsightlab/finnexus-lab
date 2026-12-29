/** Small, bounded XLSX writer for local report outputs. Inline string cells never execute formulas. */
import {InputError} from './business-intelligence';
export type Sheet={name:string;rows:(string|number)[][]};
const utf=new TextEncoder();
const xml=(s:string)=>s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'\uFFFD').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const col=(n:number)=>{let out='';for(n++;n>0;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;return out;};
const crcTable=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let i=0;i<8;i++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
const crc32=(u:Uint8Array)=>{let c=0xffffffff;for(const b of u)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;};
const make=(size:number)=>new Uint8Array(size);
const set16=(b:Uint8Array,o:number,v:number)=>new DataView(b.buffer,b.byteOffset,b.byteLength).setUint16(o,v,true);
const set32=(b:Uint8Array,o:number,v:number)=>new DataView(b.buffer,b.byteOffset,b.byteLength).setUint32(o,v,true);
function zip(files:Record<string,string>){
 const segments:Uint8Array[]=[],central:Uint8Array[]=[];let offset=0,centralSize=0;
 for(const [name,text] of Object.entries(files)){const n=utf.encode(name),data=utf.encode(text);if(data.length>24_000_000||offset+data.length>32_000_000)throw new InputError('Workbook exceeds the local export size limit. Export individual CSV reports instead.');const crc=crc32(data);
  const l=make(30+n.length);set32(l,0,0x04034b50);set16(l,4,20);set16(l,6,0x0800);set32(l,14,crc);set32(l,18,data.length);set32(l,22,data.length);set16(l,26,n.length);l.set(n,30);segments.push(l,data);
  const c=make(46+n.length);set32(c,0,0x02014b50);set16(c,4,20);set16(c,6,20);set16(c,8,0x0800);set32(c,16,crc);set32(c,20,data.length);set32(c,24,data.length);set16(c,28,n.length);set32(c,42,offset);c.set(n,46);central.push(c);centralSize+=c.length;offset+=l.length+data.length;
 }
 const end=make(22);set32(end,0,0x06054b50);set16(end,8,central.length);set16(end,10,central.length);set32(end,12,centralSize);set32(end,16,offset);
 const output=make(offset+centralSize+end.length);let p=0;for(const s of [...segments,...central,end]){output.set(s,p);p+=s.length;}return output;
}
export function writeReportWorkbook(sheets:Sheet[]){
 if(!sheets.length||sheets.length>32)throw new InputError('Choose between 1 and 32 report sheets.');
 const names=new Set<string>(),labels:string[]=[];let cells=0;
 for(const s of sheets){let base=s.name.replace(/[\\/?*\[\]:]/g,' ').replace(/^'+|'+$/g,'').trim().slice(0,27)||'Report',name=base,i=1;while(names.has(name.toLowerCase()))name=base+' '+(++i);names.add(name.toLowerCase());labels.push(name);
  cells+=s.rows.reduce((sum,r)=>sum+r.length,0);if(s.rows.length>5001||s.rows.some(r=>r.length>120)||cells>350000)throw new InputError('Workbook too large. Export individual CSVs instead.');
 }
 const files:Record<string,string>={};
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 files['[Content_Types].xml']='<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
 files['_rels/.rels']='<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';
 files['xl/workbook.xml']='<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+labels.map((n,i)=>'<sheet name="'+xml(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';
 files['xl/_rels/workbook.xml.rels']='<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'</Relationships>';
 sheets.forEach((s,i)=>{files['xl/worksheets/sheet'+(i+1)+'.xml']='<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>'+s.rows.map((row,y)=>'<row r="'+(y+1)+'">'+row.map((v,x)=>{const ref=col(x)+(y+1);return typeof v==='number'&&Number.isFinite(v)?'<c r="'+ref+'"><v>'+String(v)+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xml(String(v).slice(0,32767))+'</t></is></c>';}).join('')+'</row>').join('')+'</sheetData></worksheet>';});
 return zip(files);
}
