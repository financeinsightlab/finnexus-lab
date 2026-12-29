import {describe,it,expect} from 'vitest';
import {rollingPlan,PLAN_OPENING_COLUMNS,PLAN_DRIVER_COLUMNS} from '@/lib/business-rolling-plan';
import {calculateConnected} from '@/lib/business-data-workbench';
import {snapshotInput} from '@/lib/business-report-history';
const opening=PLAN_OPENING_COLUMNS.join(',')+'\n2026-12,1000,100,50,25';
const driver=PLAN_DRIVER_COLUMNS.join(',')+'\nbase,2027-01,100,10,4000,100,50,20,10,2500,31,0,0,40,100\nbase,2027-02,100,10,4000,100,50,20,10,2500,0,0,0,0,0';
describe('Rolling monthly financial and cash plan',()=>{
 it('computes exact linked P&L, working capital and cash bridge',()=>{const r=rollingPlan(opening,driver),m=r.scenarios[0].monthly[0];expect(m).toMatchObject({revenue:100000,cogs:40000,gross:60000,ebitda:45000,ebit:43000,pretax:42000,tax:10500,net:31500,endingAR:100000,endingInventory:0,endingAP:0,workingCapitalDelta:87500,operatingCash:-54000,cashMovement:-48000,endingCash:52000});expect(r.scenarios[0].monthly[1].openingCash).toBe(52000);expect(r.scenarios[0].monthly[1].workingCapitalDelta).toBe(-100000);});
 it('requires common opening position and complete comparable months',()=>{expect(()=>rollingPlan(opening,driver+'\nupside,2027-01,120,10,4000,100,50,20,10,2500,31,0,0,40,100')).toThrow('same complete months');expect(()=>rollingPlan(opening,driver.replace('2027-02','2027-03'))).toThrow('consecutive');});
 it('rejects missing drivers and extreme amounts',()=>{expect(()=>rollingPlan(opening,driver.replace('4000','10001'))).toThrow('basis points');expect(()=>rollingPlan(opening,driver.replace('100,10,4000','10000000,999999999,4000'))).toThrow('safe calculation limit');});
 it('publishes report and valid saved summary with actual driver details',()=>{const c=calculateConnected({plan_opening:opening,plan_drivers:driver},'2026-12-01','2026-12-29');expect(c.errors).toEqual([]);expect(c.reports[0].id).toBe('rolling-plan');expect(c.reports[0].details?.[1].id).toBe('plan-cash-bridge');expect(snapshotInput.safeParse({label:'Plan review',periodStart:'2026-12-01',snapshotDate:'2026-12-29',reports:c.reports.map(x=>({id:x.id,title:x.title,metrics:x.metrics}))}).success).toBe(true);});
});
