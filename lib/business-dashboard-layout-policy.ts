import {z} from 'zod';
import {datasetId,datasetRole} from './business-dataset-policy';
import {MAX_DASHBOARD_PINS,dashboardPinKey} from './business-dashboard-layout';
const pin=z.object({reportId:z.string().min(1).max(120).regex(/^[a-zA-Z0-9_-]+$/),metric:z.string().min(1).max(160).refine(v=>!/[\u0000-\u001f\u007f]/.test(v))}).strict();
export const dashboardLayoutSave=z.object({orgId:datasetId,pins:z.array(pin).max(MAX_DASHBOARD_PINS),expectedRevision:z.number().int().min(0).max(2147483646).nullable()}).strict().refine(v=>new Set(v.pins.map(dashboardPinKey)).size===v.pins.length,'Duplicate metrics');
export function canSavePrivateLayout(role:string|undefined){return datasetRole(role,false);}
export function layoutRevisionMatches(current:number|null,expected:number|null){return current===expected||(current===null&&expected===0);}
