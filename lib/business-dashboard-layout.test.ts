import {describe,it,expect} from 'vitest';
import {parseDashboardLayout,resolvedDashboardLayout,MAX_DASHBOARD_PINS} from './business-dashboard-layout';
import type {WorkbookResult} from './business-data-workbench';
const report=(value:string):WorkbookResult=>({id:'cash',title:'Cash',metrics:[['Net cash',value]],columns:[],rows:[],note:'fixture'});
describe('privacy-preserving KPI layouts',()=>{
 it('only saves identifiers, never copied report values',()=>expect(parseDashboardLayout([{reportId:'cash',metric:'Net cash',value:'confidential'}])).toEqual([{reportId:'cash',metric:'Net cash'}]));
 it('deduplicates and bounds saved pin count',()=>{const p={reportId:'cash',metric:'Net cash'};expect(parseDashboardLayout([p,p,null,{}])).toEqual([p]);expect(parseDashboardLayout(Array.from({length:20},(_,i)=>({reportId:'cash',metric:String(i)})))).toHaveLength(MAX_DASHBOARD_PINS);});
 it('restores current values instead of stale values and skips missing metrics',()=>{const pins=[{reportId:'cash',metric:'Net cash'},{reportId:'missing',metric:'Absent'}];expect(resolvedDashboardLayout(pins,[report('₹5,000')])).toMatchObject([{value:'₹5,000'}]);expect(resolvedDashboardLayout(pins,[report('₹7,000')])[0].value).toBe('₹7,000');});
});
