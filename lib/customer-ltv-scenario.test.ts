import {describe,it,expect} from 'vitest';
import {customerLtvScenario} from './customer-ltv-scenario';
const input={monthlyContribution:'100',monthlyRetentionPct:'50',acquisitionCost:'120',horizonMonths:'3',annualDiscountPct:'0'};
describe('customer lifetime contribution scenarios',()=>{
 it('computes cohort survival and payback transparently',()=>{const r=customerLtvScenario(input);expect(r.rows.map(m=>m.expectedContribution)).toEqual([100,50,25]);expect(r.discountedLtv).toBe(175);expect(r.netAfterCac).toBe(55);expect(r.paybackMonth).toBe(2);});
 it('discounts later expected contribution and handles zero acquisition cost',()=>{const r=customerLtvScenario({...input,annualDiscountPct:'12',acquisitionCost:'0'});expect(r.discountedLtv).toBeLessThan(175);expect(r.ltvCac).toBeNull();expect(r.paybackMonth).toBeNull();});
 it('does not claim payback on loss or missing/invalid assumptions',()=>{expect(customerLtvScenario({...input,monthlyContribution:'-10'}).paybackMonth).toBeNull();expect(()=>customerLtvScenario({...input,monthlyRetentionPct:'101'})).toThrow();expect(()=>customerLtvScenario({...input,horizonMonths:'1.5'})).toThrow();expect(()=>customerLtvScenario({...input,monthlyContribution:''})).toThrow();});
});
