import {describe,it,expect} from 'vitest';
import {answerReportQuestion} from './business-report-evidence';
import type {WorkbookResult} from './business-data-workbench';
const r:WorkbookResult={id:'orders',title:'Settlement report',metrics:[['Net sales','₹1,600'],['Difference','₹100']],columns:['Order'],rows:[['PRIVATE-ORDER']],note:'Differences might be timing, not losses.',actions:['Review settlement dates.']};
describe('local report evidence assistant',()=>{
 it('returns exact displayed metric and its source, not raw details',()=>{const a=answerReportQuestion(r,'What is net sales?');expect(a.kind).toBe('metric');expect(a.text).toContain('₹1,600');expect(a.evidence[0]).toContain('Settlement report');expect(JSON.stringify(a)).not.toContain('PRIVATE-ORDER');});
 it('uses calculated action suggestions and existing limitation',()=>{const a=answerReportQuestion(r,'What should I review?');expect(a.kind).toBe('actions');expect(a.text).toContain('Review settlement dates.');expect(a.note).toContain('not losses');});
 it('refuses unknown forecasts and no fabricated values',()=>{expect(answerReportQuestion(r,'Predict revenue for next year').kind).toBe('unsupported');expect(answerReportQuestion({...r,actions:[]},'Next actions').text).toContain('does not establish');});
});
