import {describe,it,expect} from 'vitest';
import {ECOM_HEADERS} from '@/lib/business-intelligence';
import {marketingAttribution,ATTRIBUTION_COLUMNS,MARKETING_SPEND_COLUMNS} from '@/lib/business-marketing-attribution';
import {calculateConnected} from '@/lib/business-data-workbench';
import {snapshotInput} from '@/lib/business-report-history';
const orders=ECOM_HEADERS.join(',')+'\nA,Store,SKU,2026-12-01,100.01,0,0,10,5,10,20,60,60\nB,Store,SKU,2026-12-02,50,0,0,2,3,0,15,40,40';
const credits=ATTRIBUTION_COLUMNS.join(',')+'\nStore,A,Search,Alpha,3333\nStore,A,Social,Beta,6667';
const spend=MARKETING_SPEND_COLUMNS.join(',')+'\nS1,2026-12-01,Search,Alpha,10\nS2,2026-12-02,Social,Beta,20\nS3,2026-12-02,Search,No orders,5';
describe('Explicit marketing attribution',()=>{
 it('uses exact cent allocation, explicit spend and no invented credit',()=>{const r=marketingAttribution(orders,credits,spend,'2026-12-01','2026-12-29');expect(r.attributedRevenue).toBe(10001);expect(r.net).toBe(15001);expect(r.audit.reduce((s,x)=>s+x.revenue,0)).toBe(10001);expect(r.audit.reduce((s,x)=>s+x.preAdContribution,0)).toBe(6501);expect(r.unattributed.map(x=>x.orderId)).toEqual(['B']);expect(r.campaigns.find(x=>x.campaign==='No orders')).toMatchObject({revenue:0,spend:500,roas:0,afterSpend:-500});expect(r.campaigns.find(x=>x.campaign==='Alpha')?.roas).toBeCloseTo(3.333);});
 it('rejects incomplete weights and unknown orders instead of guessing',()=>{expect(()=>marketingAttribution(orders,credits.replace('6667','6000'),spend,'2026-12-01','2026-12-29')).toThrow('exactly 10,000');expect(()=>marketingAttribution(orders,credits.replace('Store,A','Store,X'),spend,'2026-12-01','2026-12-29')).toThrow('not in the supplied order');});
 it('does not infer missing campaign cost as zero',()=>{const r=marketingAttribution(orders,credits,MARKETING_SPEND_COLUMNS.join(',')+'\nS1,2026-12-01,Search,Alpha,10','2026-12-01','2026-12-29');expect(r.campaigns.find(x=>x.campaign==='Beta')).toMatchObject({spendRows:0,roas:null,afterSpend:null});});
 it('produces connected output and valid private summary',()=>{const r=calculateConnected({orders,attribution:credits,marketing_spend:spend},'2026-12-01','2026-12-29');expect(r.errors).toEqual([]);expect(r.reports.map(x=>x.id)).toContain('marketing-attribution');expect(snapshotInput.safeParse({label:'Marketing performance',periodStart:'2026-12-01',snapshotDate:'2026-12-29',reports:r.reports.map(x=>({id:x.id,title:x.title,metrics:x.metrics}))}).success).toBe(true);});
});
