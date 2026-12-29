import {describe,it,expect} from 'vitest';
import {createHash,randomBytes} from 'node:crypto';
import {DATASET_CONSENT_VERSION,DATASET_FILE_LIMIT,DATASET_WORKSPACE_BYTES,DATASET_WORKSPACE_COUNT,DATASET_GLOBAL_BYTES,DATASET_GLOBAL_COUNT,canStoreDataset,datasetRole,datasetUploadInput,datasetUpdateInput} from '@/lib/business-dataset-policy';
import {boundedDatasetJSON,datasetKey,decodeDatasetFile,decryptDataset,encryptDataset} from '@/lib/business-dataset-vault';
import {compareWorkspacePeriods,binaryToBase64,parseSavedSource} from '@/lib/business-dataset-compare';
import {writeReportWorkbook} from '@/lib/business-xlsx-export';
import {DEMO_INVOICES,DEMO_EXPENSES} from '@/lib/business-intelligence';
const csv='date,amount\n2026-01-01,90';
const payload={orgId:'org-123',label:'January',fileName:'January.csv',periodStart:'2026-01-01',periodEnd:'2026-01-31',versionOf:null,consent:DATASET_CONSENT_VERSION,content:Buffer.from(csv).toString('base64')};
describe('Private company dataset validation',()=>{
 it('requires explicit consent and valid filenames and paired period bounds',()=>{
  expect(datasetUploadInput.safeParse(payload).success).toBe(true);
  expect(datasetUploadInput.safeParse({...payload,consent:false}).success).toBe(false);
  for(const fileName of ['../x.csv','x\\z.csv','test.xls','test.xlsm','x.exe','x\n.csv'])expect(datasetUploadInput.safeParse({...payload,fileName}).success).toBe(false);
  expect(datasetUploadInput.safeParse({...payload,periodStart:'2026-02-30'}).success).toBe(false);
  expect(datasetUploadInput.safeParse({...payload,periodEnd:null}).success).toBe(false);
  expect(datasetUploadInput.safeParse({...payload,periodStart:null,periodEnd:null}).success).toBe(true);
  expect(datasetUploadInput.safeParse({...payload,periodEnd:'2025-12-01'}).success).toBe(false);
  expect(datasetUploadInput.safeParse({...payload,ownerId:'forged-user'}).success).toBe(false);
  expect(datasetUploadInput.safeParse({...payload,content:'a'.repeat(3_000_000)}).success).toBe(false);
 });
 it('won’t write from unknown or viewer roles and doesn’t privilege platform-admin role',()=>{
  expect(datasetRole('OWNER',true)).toBe(true);expect(datasetRole('ADMIN',true)).toBe(true);
  expect(datasetRole('MEMBER',true)).toBe(false);expect(datasetRole('MEMBER')).toBe(true);
  for(const role of ['SITE_ADMIN','ANALYST','',undefined])expect(datasetRole(role)).toBe(false);
  expect(datasetUpdateInput.safeParse({action:'delete',orgId:'o',id:'d',confirmation:'hide'}).success).toBe(false);
  expect(datasetUpdateInput.safeParse({action:'delete',orgId:'o',id:'d',confirmation:'DELETE'}).success).toBe(true);
  expect(datasetUpdateInput.safeParse({action:'profile',orgId:'o',industry:'Retail',natureOfWork:'Product sales\nSupport services',currency:'INR'}).success).toBe(true);
 });
 it('checks count, global and per-tenant byte caps before storing any bytes',()=>{
  expect(canStoreDataset(0,0,0,0,DATASET_FILE_LIMIT)).toBe(true);
  expect(canStoreDataset(DATASET_WORKSPACE_COUNT,0,0,0,1)).toBe(false);
  expect(canStoreDataset(0,DATASET_WORKSPACE_BYTES,0,0,1)).toBe(false);
  expect(canStoreDataset(0,0,DATASET_GLOBAL_COUNT,0,1)).toBe(false);
  expect(canStoreDataset(0,0,0,DATASET_GLOBAL_BYTES,1)).toBe(false);
  expect(canStoreDataset(0,0,0,0,DATASET_FILE_LIMIT+1)).toBe(false);
 });
 it('rejects malformed base64, binary disguised as CSV and malformed or oversized XLSX',()=>{
  expect(decodeDatasetFile(payload.content,payload.fileName).toString()).toBe(csv);
  for(const content of ['a===','wrong!','AAB=','AA==','aGVsbG8sYQpi'])expect(()=>decodeDatasetFile(content,'source.csv')).toThrow();
  expect(()=>decodeDatasetFile(Buffer.from([0xff,0xfe,0xfd]).toString('base64'),'source.csv')).toThrow();
  expect(()=>decodeDatasetFile(Buffer.from('PKnotzip').toString('base64'),'source.xlsx')).toThrow();
  const workbook=Buffer.from(writeReportWorkbook([{name:'Dataset',rows:[['date','amount'],['2026-01-01',90]]}]));
  expect(decodeDatasetFile(workbook.toString('base64'),'original.xlsx').equals(workbook)).toBe(true);
  const corrupt=Buffer.from(workbook);const dir=corrupt.readUInt32LE(corrupt.length-22+16);corrupt.writeUInt32LE(50_000_000,dir+24);expect(()=>decodeDatasetFile(corrupt.toString('base64'),'source.xlsx')).toThrow();
 });
 it('reads body stream with actual-byte protection even without Content-Length',async()=>{
  const bytes=new TextEncoder().encode('{"value":"'+('x'.repeat(300))+'"}');
  const req=new Request('https://kunwaranalytics.in/api',{method:'POST',headers:{'Content-Type':'application/json'},body:bytes});
  expect(await boundedDatasetJSON(req,1024)).toEqual({value:'x'.repeat(300)});
  const forged=new Request('https://kunwaranalytics.in/api',{method:'POST',headers:{'Content-Type':'application/json','Content-Length':'10'},body:bytes});
  await expect(boundedDatasetJSON(forged,128)).rejects.toMatchObject({status:413});
  await expect(boundedDatasetJSON(new Request('https://kunwaranalytics.in/api',{method:'POST',headers:{'Content-Type':'text/plain'},body:'{}'}))).rejects.toMatchObject({status:415});
 });
});
describe('Private dataset encryption and browser reporting',()=>{
 it('requires dedicated 256-bit canonical base64 key, and binds ciphertext to tenant and immutable version',()=>{
  const key=randomBytes(32),b=Buffer.from(csv),meta={id:'a',orgId:'company-a',seriesId:'s',version:1,fileName:'sample.csv',byteCount:b.length};
  expect(datasetKey(key.toString('base64'))?.equals(key)).toBe(true);
  expect(datasetKey('invalid')).toBeNull();
  const encrypted=encryptDataset(b,key,meta);
  expect(encrypted.ciphertext.toString()).not.toContain(csv);
  expect(decryptDataset(encrypted.ciphertext,encrypted.nonce,encrypted.tag,key,meta).equals(b)).toBe(true);
  expect(()=>decryptDataset(encrypted.ciphertext,encrypted.nonce,encrypted.tag,key,{...meta,orgId:'company-b'})).toThrow();
  expect(()=>decryptDataset(encrypted.ciphertext,encrypted.nonce,encrypted.tag,key,{...meta,version:2})).toThrow();
  expect(()=>decryptDataset(encrypted.ciphertext,encrypted.nonce,encrypted.tag,randomBytes(32),meta)).toThrow();
  encrypted.ciphertext[0]^=1;expect(()=>decryptDataset(encrypted.ciphertext,encrypted.nonce,encrypted.tag,key,meta)).toThrow();
 });
 it('preserves raw CSV bytes for download and re-import',async()=>{
  const original=new TextEncoder().encode(csv+'\r\n').buffer;
  const restored=decodeDatasetFile(binaryToBase64(original),'original.csv');
  expect(createHash('sha256').update(restored).digest('hex')).toBe(createHash('sha256').update(new Uint8Array(original)).digest('hex'));
  expect(await parseSavedSource('original.csv',original)).toEqual([{name:'original.csv',csv:csv+'\r\n'}]);
 });
 it('compares two independently supplied invoice and expense periods, rejecting duplicate roles and invalid dates',()=>{
  const later=[{name:'invoice.csv',csv:DEMO_INVOICES},{name:'expense.csv',csv:DEMO_EXPENSES}];
  const early=[{name:'invoice.csv',csv:DEMO_INVOICES.split('\n').slice(0,2).join('\n')},{name:'expense.csv',csv:DEMO_EXPENSES.split('\n').filter((x,i)=>i===0||x.includes('2026-11-')).join('\n')}];
  const result=compareWorkspacePeriods(early,later,'2026-11-01','2026-11-30','2026-12-01','2026-12-29');
  expect(result.errors).toEqual([]);
  const rev=result.reports.find(r=>r.id==='cash')?.rows.find(r=>r.metric==='Revenue');
  expect(rev?.difference).toEqual({unit:'INR',change:125000});
  expect(()=>compareWorkspacePeriods([...early,early[0]],later,'2026-11-01','2026-11-30','2026-12-01','2026-12-29')).toThrow(/More than one/);
  expect(()=>compareWorkspacePeriods(early,later,'2026-11-30','2026-11-01','2026-12-01','2026-12-29')).toThrow(/valid start/);
 });
});
