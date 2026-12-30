import {numericMetric} from './business-report-history';
export type SavedMetricSnapshot={id:string;label:string;periodStart:string;snapshotDate:string;createdAt:string;reports:{id:string;title:string;metrics:[string,string][]}[]};
function day(s:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const d=Date.parse(s+'T00:00:00Z');return Number.isFinite(d)&&new Date(d).toISOString().slice(0,10)===s?d:null;}
export function historyMetricOptions(snapshots:SavedMetricSnapshot[]){
 const seen=new Map<string,{reportId:string;title:string;metric:string}>();
 for(const snapshot of snapshots)for(const report of snapshot.reports)for(const [metric,value] of report.metrics){if(numericMetric(value))seen.set(JSON.stringify([report.id,metric]),{reportId:report.id,title:report.title,metric});}
 return [...seen.values()].sort((a,b)=>a.title.localeCompare(b.title)||a.metric.localeCompare(b.metric));
}
export function metricHistory(snapshots:SavedMetricSnapshot[],reportId:string,metric:string){
 const rows=snapshots.flatMap(s=>{const match=s.reports.filter(r=>r.id===reportId);if(match.length!==1)return [];const values=match[0].metrics.filter(([k])=>k===metric);if(values.length!==1)return [];const parsed=numericMetric(values[0][1]),start=day(s.periodStart),end=day(s.snapshotDate);if(!parsed||!Number.isFinite(parsed.value)||start===null||end===null||end<start)return [];return [{id:s.id,label:s.label,start:s.periodStart,end:s.snapshotDate,createdAt:s.createdAt,days:(end-start)/86400000+1,display:values[0][1],unit:parsed.unit,value:parsed.value}];}).sort((a,b)=>a.end.localeCompare(b.end)||a.start.localeCompare(b.start)||a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
 return rows.map((row,i)=>{const prior=rows[i-1];let change:number|null=null,reason='No previous supplied observation';if(prior){if(prior.unit!==row.unit)reason='Different units';else if(prior.days!==row.days)reason='Different reporting period lengths';else if(prior.end>=row.start)reason='Overlapping periods or another saved version';else {change=Number((row.value-prior.value).toFixed(2));reason='Comparable stated length/unit and no overlap';}}return {...row,change,reason};});
}
