import type {WorkbookResult} from './business-data-workbench';
export type DashboardPin={reportId:string;metric:string};
export const MAX_DASHBOARD_PINS=12;
export const DASHBOARD_LAYOUT_KEY='kunwar-business-dashboard-layout-v1';
const identifier=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=160&&!/[\u0000-\u001f\u007f]/.test(v);
export function dashboardPinKey(pin:DashboardPin){return JSON.stringify([pin.reportId,pin.metric]);}
export function parseDashboardLayout(input:unknown):DashboardPin[]{
 if(!Array.isArray(input))return [];
 const pins:DashboardPin[]=[];const seen=new Set<string>();
 for(const item of input){
  if(!item||typeof item!=='object'||!identifier(item.reportId)||!identifier(item.metric))continue;
  const pin={reportId:item.reportId as string,metric:item.metric as string};const key=dashboardPinKey(pin);
  if(seen.has(key))continue;seen.add(key);pins.push(pin);if(pins.length===MAX_DASHBOARD_PINS)break;
 }
 return pins;
}
export function dashboardMetrics(reports:WorkbookResult[]){
 return reports.flatMap(r=>r.metrics.map(([metric,value])=>({reportId:r.id,reportTitle:r.title,metric,value})));
}
export function resolvedDashboardLayout(pins:DashboardPin[],reports:WorkbookResult[]){
 const current=new Map(dashboardMetrics(reports).map(m=>[dashboardPinKey(m),m]));
 return pins.flatMap(pin=>{const found=current.get(dashboardPinKey(pin));return found?[found]:[];});
}
