import {describe,it,expect} from 'vitest';
import {dashboardLayoutSave,canSavePrivateLayout,layoutRevisionMatches} from './business-dashboard-layout-policy';
const payload={orgId:'org1',pins:[{reportId:'cash',metric:'Net cash'}],expectedRevision:null};
describe('private company dashboard layout policy',()=>{
 it('accepts only bounded identifiers, rejects financial values and client user identifiers',()=>{expect(dashboardLayoutSave.safeParse(payload).success).toBe(true);expect(dashboardLayoutSave.safeParse({...payload,userId:'other'}).success).toBe(false);expect(dashboardLayoutSave.safeParse({...payload,pins:[{...payload.pins[0],value:'secret'}]}).success).toBe(false);expect(dashboardLayoutSave.safeParse({...payload,pins:[payload.pins[0],payload.pins[0]]}).success).toBe(false);expect(dashboardLayoutSave.safeParse({...payload,pins:Array.from({length:13},(_,i)=>({reportId:'cash',metric:String(i)}))}).success).toBe(false);});
 it('permits authenticated members only for their own private preference',()=>{expect(['OWNER','ADMIN','MEMBER'].every(canSavePrivateLayout)).toBe(true);expect(canSavePrivateLayout('VIEWER')).toBe(false);expect(canSavePrivateLayout(undefined)).toBe(false);});
 it('rejects stale or blind overwrites',()=>{expect(layoutRevisionMatches(null,null)).toBe(true);expect(layoutRevisionMatches(2,2)).toBe(true);expect(layoutRevisionMatches(3,2)).toBe(false);expect(layoutRevisionMatches(3,null)).toBe(false);});
});
