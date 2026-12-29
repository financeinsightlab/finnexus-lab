import {describe,it,expect} from 'vitest';import {cashRunwayReview} from './business-cash-runway';
const rows=[{week:1,end:'2027-01-07',closing:8000},{week:2,end:'2027-01-14',closing:4000},{week:3,end:'2027-01-21',closing:-1000}];
describe('cash runway and minimum buffer review',()=>{
 it('flags first buffer breach, first negative week, and modeled minimum injection',()=>{expect(cashRunwayReview(10000,rows,'50')).toMatchObject({floor:5000,firstBufferWeek:2,firstNegativeWeek:3,weeksBelowBuffer:2,requiredCash:6000,minimum:-1000});});
 it('reports immediate gap when opening cash is already below buffer',()=>{expect(cashRunwayReview(3000,rows,'50').firstBufferWeek).toBe(0);expect(cashRunwayReview(10000,[rows[0]],'10').firstBufferWeek).toBeNull();});
 it('rejects negative threshold or malformed inputs',()=>{expect(()=>cashRunwayReview(10000,rows,'-1')).toThrow();expect(()=>cashRunwayReview(10000,[],'0')).toThrow();});
});
