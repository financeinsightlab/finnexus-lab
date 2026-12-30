import {describe,it,expect} from 'vitest';import {selectReportSummaries,toggleReportSummary,MAX_SAVED_REPORTS} from './business-summary-selection';
describe('explicit saved report selection',()=>{
 it('preserves all default reports only within API limit, never silently truncates larger sets',()=>{const reports=Array.from({length:17},(_,i)=>({id:String(i),value:i}));expect(selectReportSummaries(reports,null)).toEqual([]);expect(selectReportSummaries(reports.slice(0,16),null)).toHaveLength(16);expect(selectReportSummaries(reports,['10','missing','2']).map(x=>x.id)).toEqual(['2','10']);});
 it('adds or removes valid selected identifiers without exceeding cap',()=>{const ids=Array.from({length:MAX_SAVED_REPORTS},(_,i)=>String(i));expect(toggleReportSummary(ids,'new')).toEqual(ids);expect(toggleReportSummary(ids,'0')).toHaveLength(15);expect(toggleReportSummary([],'a')).toEqual(['a']);});
});
