import { z } from 'zod';

export const DATASET_FILE_LIMIT = 2_000_000;
export const DATASET_WORKSPACE_BYTES = 8_000_000;
export const DATASET_GLOBAL_BYTES = 32_000_000;
export const DATASET_WORKSPACE_COUNT = 24;
export const DATASET_GLOBAL_COUNT = 500;
export const DATASET_BODY_LIMIT = Math.ceil(DATASET_FILE_LIMIT / 3) * 4 + 4096;
export const DATASET_CONSENT_VERSION = 'private-source-v1';
export const datasetId = z.string().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value, 'Invalid calendar date.');
const clean = (length:number) => z.string().trim().max(length).refine(s=>!/[\u0000-\u001f\u007f]/.test(s),'Control characters are not allowed.');
const profileText=z.string().trim().max(1000).refine(s=>!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s),'Control characters are not allowed.');
const filename = clean(160).refine(s=>s.length>4 && /\.(csv|xlsx|tsv|json)$/i.test(s) && !/[/\\]/.test(s) && !/^\./.test(s),'Use a CSV, XLSX, TSV or JSON filename.');
export const datasetUploadInput = z.object({
  orgId:datasetId,
  label:clean(80).refine(s=>s.length>0),
  fileName:filename,
  periodStart:date.nullable(),
  periodEnd:date.nullable(),
  versionOf:datasetId.nullable(),
  consent:z.literal(DATASET_CONSENT_VERSION),
  content:z.string().min(4).max(Math.ceil(DATASET_FILE_LIMIT / 3) * 4).regex(/^[A-Za-z0-9+/]+={0,2}$/)
}).strict().refine(x=>(x.periodStart===null && x.periodEnd===null)||!!(x.periodStart&&x.periodEnd&&x.periodStart<=x.periodEnd),'Supply both period dates in order, or neither.');
export const datasetUpdateInput = z.discriminatedUnion('action',[
  z.object({action:z.literal('profile'),orgId:datasetId,industry:clean(100),natureOfWork:profileText,currency:z.enum(['INR','USD','EUR','GBP','AED','SGD','OTHER'])}).strict(),
  z.object({action:z.enum(['archive','restore']),orgId:datasetId,id:datasetId}).strict(),
  z.object({action:z.literal('delete'),orgId:datasetId,id:datasetId,confirmation:z.literal('DELETE')}).strict(),
]);
export type DatasetProfile = {industry:string;natureOfWork:string;currency:string};
export type SavedDataset = {
  id:string;seriesId:string;version:number;label:string;fileName:string;byteCount:number;periodStart:string|null;periodEnd:string|null;createdAt:string;archivedAt:string|null;
};
export function datasetRole(role: string|undefined, write = false) {
  return write ? role==='OWNER'||role==='ADMIN' : ['OWNER','ADMIN','MEMBER'].includes(role??'');
}
export function canStoreDataset(count:number,bytes:number,globalCount:number,globalBytes:number,newBytes:number){
  return Number.isSafeInteger(newBytes)&&newBytes>0&&newBytes<=DATASET_FILE_LIMIT&&count<DATASET_WORKSPACE_COUNT&&bytes+newBytes<=DATASET_WORKSPACE_BYTES&&globalCount<DATASET_GLOBAL_COUNT&&globalBytes+newBytes<=DATASET_GLOBAL_BYTES;
}
