import {describe,it,expect} from 'vitest';import {selectReportPackPreset} from './business-report-presets';
describe('business report pack presets',()=>{
 it('selects only present exact reports and identifies missing expected sections',()=>{const result=selectReportPackPreset('finance-close',['cash','orders','trial-balance-review']);expect(result.matched).toEqual(['cash','trial-balance-review']);expect(result.excluded).toEqual(['orders']);expect(result.missing.map(x=>x.id)).toEqual(['cash-ledger','budget','open-receivable','open-payable']);});
 it('does not silently invent absent data or export unrelated reports',()=>{const r=selectReportPackPreset('board',['orders']);expect(r.matched).toEqual([]);expect(r.excluded).toEqual(['orders']);expect(r.missing).toHaveLength(6);});
});