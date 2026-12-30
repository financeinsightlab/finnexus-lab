import {describe,it,expect} from 'vitest';
import {reviewDateCoverage} from './business-date-coverage';
describe('explicit historical transaction date coverage',()=>{
 it('reports only observed dates up to cutoff and flags later or malformed records without changing source',()=>{
  const csv='id,date\nA,2026-12-01\nB,2026-12-20\nC,2026-12-31\nD,2026-02-30\nE,\nF,20/12/2026';
  const r=reviewDateCoverage(csv,'date','2026-12-29',7);
  expect(r).toMatchObject({records:6,covered:2,blanks:1,invalid:2,afterCutoff:1,firstDate:'2026-12-01',lastDate:'2026-12-20',latestAgeDays:9,status:'Latest observed date exceeds selected tolerance'});
  expect(r.flagged).toEqual([{record:3,reason:'Later than report date'},{record:4,reason:'Invalid date'},{record:6,reason:'Invalid date'}]);expect(csv).toContain('C,2026-12-31');
 });
 it('does not infer completeness from the latest date or accept invalid cutoff',()=>{
  expect(reviewDateCoverage('date\n2026-12-29','date','2026-12-29',0)).toMatchObject({latestAgeDays:0,status:'Latest observed date falls within selected tolerance'});
  expect(reviewDateCoverage('date\n2027-01-01','date','2026-12-29',7)).toMatchObject({covered:0,lastDate:null,latestAgeDays:null});
  expect(()=>reviewDateCoverage('date\n2026-12-29','date','2026-02-30',7)).toThrow();
  expect(()=>reviewDateCoverage('date\n2026-12-29','date','2026-12-29',367)).toThrow();
 });
});
