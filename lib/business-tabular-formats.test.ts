import {describe,it,expect} from 'vitest';
import {tabularToCSV} from './business-tabular-formats';
import {parseCSV} from './business-intelligence';
describe('strict local TSV and flat JSON normalization',()=>{
 it('preserves quoted tabs, commas, line breaks and leading zeroes',()=>{const input='ID\tName\tAmount\r\n001\t"X\tY, Inc."\t12.34\r\n002\t"Line\nTwo"\t0';const r=parseCSV(tabularToCSV(input,'tsv'));expect(r).toEqual([['ID','Name','Amount'],['001','X\tY, Inc.','12.34'],['002','Line\nTwo','0']]);});
 it('preserves JSON number lexical precision, scalar values, missing fields and original input',()=>{const input='[{"id":"001","amount":9007199254740993,"flag":true},{"id":"002","amount":null,"note":"x,y"}]';expect(parseCSV(tabularToCSV(input,'json'))).toEqual([['id','amount','flag','note'],['001','9007199254740993','true',''],['002','','','x,y']]);expect(input).toContain('9007199254740993');});
 it('rejects duplicate keys, normalized header collisions, nested objects, null bytes and bad TSV shape',()=>{for(const input of ['[{"a":1,"a":2}]','[{"a-b":1,"a b":2}]','[{"a":[1]}]','[{"a":"\\u0000"}]','[{"a":1},]','[{"a":null}]'])expect(()=>tabularToCSV(input,'json')).toThrow();expect(()=>tabularToCSV('a\tb\n1','tsv')).toThrow();expect(()=>tabularToCSV('a\tb\n"x\t1','tsv')).toThrow();});
});

import {decodeDatasetFile} from './business-dataset-vault';
import {datasetUploadInput,DATASET_CONSENT_VERSION} from './business-dataset-policy';
import {parseSavedSource} from './business-dataset-compare';
describe('original private tabular format boundaries',()=>{
 it('accepts explicit JSON/TSV filenames and exact original bytes, restores normalized data',async()=>{
  const raw='[{"id":"001","value":12.50}]',bytes=Buffer.from(raw);const payload={orgId:'fixture',label:'JSON',fileName:'data.json',periodStart:null,periodEnd:null,versionOf:null,consent:DATASET_CONSENT_VERSION,content:bytes.toString('base64')};
  expect(datasetUploadInput.safeParse(payload).success).toBe(true);expect(decodeDatasetFile(payload.content,'data.json')).toEqual(bytes);
  const restored=await parseSavedSource('data.json',new TextEncoder().encode(raw).buffer as ArrayBuffer);expect(parseCSV(restored[0].csv)).toEqual([['id','value'],['001','12.50']]);
  const t=Buffer.from('id\tvalue\n001\t5');expect(decodeDatasetFile(t.toString('base64'),'data.tsv')).toEqual(t);expect(()=>decodeDatasetFile(Buffer.from('[{"a":[]}]').toString('base64'),'data.json')).toThrow();expect(()=>decodeDatasetFile(t.toString('base64'),'dataXtsv')).toThrow();
 });
});
