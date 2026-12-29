import {numericMetric} from './business-report-history';
import type {WorkbookResult} from './business-data-workbench';
export type ScorecardRule={reportId:string;metric:string;unit:string;direction:'min'|'max';target:number};
export function scorecardCandidates(reports:WorkbookResult[]){
 return reports.flatMap(r=>r.metrics.flatMap(([metric,display])=>{const n=numericMetric(display);return n&&Number.isFinite(n.value)?[{reportId:r.id,reportTitle:r.title,metric,unit:n.unit,display}]:[];}));
}
export function evaluateScorecard(reports:WorkbookResult[],rules:ScorecardRule[]){
 const candidates=scorecardCandidates(reports);
 const rows=rules.slice(0,12).map(rule=>{const r=candidates.filter(x=>x.reportId===rule.reportId&&x.metric===rule.metric&&x.unit===rule.unit),candidate=r.length===1?r[0]:null,actual=candidate?numericMetric(candidate.display):null;
  if(!actual||!Number.isFinite(rule.target)||Math.abs(rule.target)>1e12||!['min','max'].includes(rule.direction))return {...rule,status:'Unavailable' as const,display:candidate?.display??'Unavailable',gap:null,reportTitle:candidate?.reportTitle??rule.reportId};
  const gap=rule.direction==='min'?actual.value-rule.target:rule.target-actual.value;
  return {...rule,status:gap>=0?'Met' as const:'Review' as const,display:candidate!.display,gap:Number(gap.toFixed(4)),reportTitle:candidate!.reportTitle};
 });
 return {rows,met:rows.filter(x=>x.status==='Met').length,review:rows.filter(x=>x.status==='Review').length,unavailable:rows.filter(x=>x.status==='Unavailable').length};
}
