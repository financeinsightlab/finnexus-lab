import {describe,it,expect} from 'vitest';
import {resolvePageContext,selectPromotions,type PromotionRules} from './targeting';
import {slotRendersOn} from './catalog';
describe('universal public promotion placements',()=>{
  it('adds classified business and market routes and blocks private layouts',()=>{
    expect(resolvePageContext('/business-solutions/planning')).toMatchObject({pageType:'BUSINESS',isHub:false,contentKey:'BUSINESS:planning'});
    expect(resolvePageContext('/markets/india').pageType).toBe('MARKET');
    for(const path of ['/admin','/auth/signin','/account','/checkout/pro','/dashboard','/learning-dashboard','/privacy'])expect(slotRendersOn('PAGE_TOP',resolvePageContext(path).pageType,false)).toBe(false);
  });
  it('requires exact selected placements and stays page-specific',()=>{
    const p:PromotionRules={id:'sample',active:true,priority:1,startsAt:null,endsAt:null,createdAt:'2026-12-01',mobileVisible:true,desktopVisible:true,targets:[{mode:'INCLUDE',targetType:'PATH',targetValue:'/business-solutions/planning',includeDescendants:false}],placements:[{slot:'PAGE_BOTTOM',weight:1}]};
    expect(selectPromotions([p],{context:resolvePageContext('/business-solutions/planning'),slot:'PAGE_BOTTOM',now:Date.parse('2026-12-29')},{limit:1}).selected).toHaveLength(1);
    expect(selectPromotions([p],{context:resolvePageContext('/business-solutions/planning'),slot:'PAGE_TOP',now:Date.parse('2026-12-29')},{limit:1}).selected).toHaveLength(0);
    expect(selectPromotions([p],{context:resolvePageContext('/business-solutions/cash-profit'),slot:'PAGE_BOTTOM',now:Date.parse('2026-12-29')},{limit:1}).selected).toHaveLength(0);
  });
});
