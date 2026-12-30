import {describe,it,expect} from 'vitest';
import {workflowMatches} from './business-workflow-search';
const w={title:'Weekly SKU demand forecast',purpose:'Review stock availability',category:'Commerce & inventory' as const,roleNames:['Historical weekly sales'],ready:false};
describe('business workflow discovery',()=>{
 it('matches title, category and role words case-insensitively',()=>{expect(workflowMatches(w,{query:'  HISTORICAL sku ',category:'all',readyOnly:false})).toBe(true);expect(workflowMatches(w,{query:'inventory',category:'Commerce & inventory',readyOnly:false})).toBe(true);expect(workflowMatches(w,{query:'GST sku',category:'all',readyOnly:false})).toBe(false);});
 it('applies explicit category and matching roles independently',()=>{expect(workflowMatches(w,{query:'',category:'Finance & cash',readyOnly:false})).toBe(false);expect(workflowMatches(w,{query:'',category:'all',readyOnly:true})).toBe(false);expect(workflowMatches({...w,ready:true},{query:'sku',category:'Commerce & inventory',readyOnly:true})).toBe(true);});
});
