import {describe,it,expect} from 'vitest';
import {ownershipProfitScenario} from './business-ownership-profit';
const h='period,entity,adjusted_profit_inr,parent_interest_pct';
describe('prepared ownership profit scenario',()=>{
 it('allocates supplied adjusted profit and losses, including exact paise reconciliation',()=>{
 const r=ownershipProfitScenario(h+'\n2026-12,Parent,1000,100\n2026-12,Subsidiary,500,80\n2026-12,Loss sub,-200,75');
 expect(r.periods[0]).toMatchObject({profit:130000,parent:125000,nci:5000,count:3,missing:[]});expect(r.rows[2]).toMatchObject({parent:-15000,nci:-5000});
 const odd=ownershipProfitScenario(h+'\n2026-12,Sub,-0.01,50').rows[0];expect(odd.parent+odd.nci).toBe(-1);expect(odd.nci).toBe(-1);
 });
 it('shows incomplete cross-period entity coverage and rejects duplicate rows and invalid percentages',()=>{
 const r=ownershipProfitScenario(h+'\n2026-11,A,10,80\n2026-12,A,10,80\n2026-12,B,100,100');
 expect(r.periods[0].missing).toEqual(['b']);expect(()=>ownershipProfitScenario(h+'\n2026-12,A,100,101')).toThrow(/interest/);expect(()=>ownershipProfitScenario(h+'\n2026-12,A,10,80\n2026-12,a,10,80')).toThrow(/Duplicate/);
 });
});
