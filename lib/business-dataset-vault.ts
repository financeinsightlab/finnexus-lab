import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {parseCSV} from './business-intelligence';
import {tabularToCSV} from './business-tabular-formats';
import {DATASET_BODY_LIMIT,DATASET_FILE_LIMIT} from './business-dataset-policy';

export class DatasetInputError extends Error{
 constructor(public status:number,message:string){super(message);}
}

export function datasetKey(value=process.env.BUSINESS_DATASET_ENCRYPTION_KEY): Buffer|null {
 if(!value||!/^[A-Za-z0-9+/]{43}=$/.test(value))return null;
 const key=Buffer.from(value,'base64');
 return key.length===32&&key.toString('base64')===value?key:null;
}
export type DatasetBinding={id:string;orgId:string;seriesId:string;version:number;fileName:string;byteCount:number};
const aad=(m:DatasetBinding)=>Buffer.from(JSON.stringify([m.id,m.orgId,m.seriesId,m.version,m.fileName,m.byteCount]),'utf8');
export function encryptDataset(plain:Uint8Array,key:Buffer,meta:DatasetBinding){
 if(plain.byteLength!==meta.byteCount||plain.byteLength<1||plain.byteLength>DATASET_FILE_LIMIT)throw Error('Invalid dataset byte count.');
 const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,nonce);
 cipher.setAAD(aad(meta));
 return {ciphertext:Buffer.concat([cipher.update(plain),cipher.final()]),nonce,tag:cipher.getAuthTag()};
}
export function decryptDataset(ciphertext:Uint8Array,nonce:Uint8Array,tag:Uint8Array,key:Buffer,meta:DatasetBinding){
 if(ciphertext.byteLength!==meta.byteCount||nonce.byteLength!==12||tag.byteLength!==16||meta.byteCount<1||meta.byteCount>DATASET_FILE_LIMIT)throw Error('Invalid dataset ciphertext.');
 const decipher=createDecipheriv('aes-256-gcm',key,nonce);decipher.setAAD(aad(meta));decipher.setAuthTag(tag);
 return Buffer.concat([decipher.update(ciphertext),decipher.final()]);
}
export async function boundedDatasetJSON(req:Request,limit=DATASET_BODY_LIMIT):Promise<unknown>{
 const declared=req.headers.get('content-length');
 if(declared&&(!/^\d+$/.test(declared)||Number(declared)>limit))throw new DatasetInputError(413,'Payload too large.');
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw new DatasetInputError(415,'JSON is required.');
 const reader=req.body?.getReader();if(!reader)throw new DatasetInputError(400,'Missing request.');
 let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(!value)continue;size+=value.byteLength;if(size>limit){await reader.cancel();throw new DatasetInputError(413,'Payload too large.');}chunks.push(value);}}
 finally{reader.releaseLock();}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));}catch{throw new DatasetInputError(400,'Invalid JSON.');}
}
/** Verify the original file is bounded, and reject dangerous ZIP metadata. No server-side unzip or workbook execution. */
export function decodeDatasetFile(content:string,fileName:string):Buffer{
 if(content.length%4!==0)throw new DatasetInputError(400,'Invalid file encoding.');
 const bytes=Buffer.from(content,'base64');
 if(!bytes.byteLength||bytes.byteLength>DATASET_FILE_LIMIT)throw new DatasetInputError(413,'File must be nonempty and no more than 2 MB.');
 if(bytes.toString('base64')!==content)throw new DatasetInputError(400,'Invalid file encoding.');
 if(/\.csv$/i.test(fileName)){
  try{const value=new TextDecoder('utf-8',{fatal:true}).decode(bytes);if(value.includes('\x00'))throw Error('Invalid control character.');
   const rows=parseCSV(value),width=rows[0].length;
   if(width>120||rows.some(row=>row.length!==width||row.some(cell=>cell.length>2000)))throw Error('Invalid table dimensions.');
  }catch{throw new DatasetInputError(400,'CSV must be UTF-8, with at most 5,000 data rows, 120 columns and 2,000 characters per cell, and consistent column counts.');}
 }else if(/\.(tsv|json)$/i.test(fileName)){
  try{const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);tabularToCSV(text,/\.tsv$/i.test(fileName)?'tsv':'json');}
  catch{throw new DatasetInputError(400,'TSV or flat JSON must be UTF-8, within the row, column, cell and 2 MB limits; nested objects or duplicate fields are not supported.');}
 }else if(/\.xlsx$/i.test(fileName)){
  const fail=()=>{throw new DatasetInputError(400,'Choose a valid, non-macro XLSX workbook within the safe ZIP limits.');};
  if(bytes.length<22||bytes.readUInt32LE(0)!==0x04034b50)fail();
  let end=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--){if(bytes.readUInt32LE(i)===0x06054b50&&i+22+bytes.readUInt16LE(i+20)===bytes.length){end=i;break;}}
  if(end<0)fail();
  const count=bytes.readUInt16LE(end+10),start=bytes.readUInt32LE(end+16),directorySize=bytes.readUInt32LE(end+12);
  if(!count||count>300||bytes.readUInt16LE(end+4)!==0||bytes.readUInt16LE(end+6)!==0||bytes.readUInt16LE(end+8)!==count||start+directorySize!==end)fail();
  const names=new Set<string>();let at=start,total=0,workbook=false,rels=false;
  for(let i=0;i<count;i++){
   if(at+46>end||bytes.readUInt32LE(at)!==0x02014b50)fail();
   const flags=bytes.readUInt16LE(at+8),method=bytes.readUInt16LE(at+10),compressed=bytes.readUInt32LE(at+20),size=bytes.readUInt32LE(at+24),n=bytes.readUInt16LE(at+28),extra=bytes.readUInt16LE(at+30),comment=bytes.readUInt16LE(at+32),local=bytes.readUInt32LE(at+42);
   if(!n||at+46+n+extra+comment>end||flags&1||![0,8].includes(method)||size>8_000_000||local+30>start||bytes.readUInt32LE(local)!==0x04034b50)fail();
   total+=size;if(total>24_000_000)fail();
   const name=bytes.toString('utf8',at+46,at+46+n);
   if(!name||name.includes('..')||name.startsWith('/')||name.includes('\\')||names.has(name)||/vbaProject|externalLinks|embeddings|\.exe$/i.test(name))fail();
   names.add(name);if(name==='xl/workbook.xml')workbook=true;if(name==='xl/_rels/workbook.xml.rels')rels=true;
   const offset=local+30+bytes.readUInt16LE(local+26)+bytes.readUInt16LE(local+28);
   if(offset+compressed>start)fail();
   at+=46+n+extra+comment;
  }
  if(at!==end||!workbook||!rels)fail();
 }else throw new DatasetInputError(400,'Only CSV, XLSX, TSV and flat JSON files are accepted.');
 return bytes;
}
