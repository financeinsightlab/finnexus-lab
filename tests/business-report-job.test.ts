import {describe,it,expect,vi} from 'vitest';
import {runBusinessReportJob} from '../scripts/run-business-report-job.mjs';
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}});
describe('opt-in private report scheduler',()=>{
 it('defaults off and performs no fetch, even with a secret',async()=>{
  const transport=vi.fn();
  expect(await runBusinessReportJob({enabled:undefined,secret:'fixture-only',fetchImpl:transport})).toEqual({state:'disabled'});
  expect(transport).not.toHaveBeenCalled();
 });
 it('uses only the fixed HTTPS endpoint and refuses redirects',async()=>{
  const fetchImpl=vi.fn(async()=>json({enabled:true,checked:3,created:1,skipped:2,errors:0,private:'do not expose'}));
  expect(await runBusinessReportJob({enabled:'true',secret:'fixture-only',fetchImpl})).toEqual({state:'complete',checked:3,created:1,skipped:2,errors:0});
  expect(fetchImpl).toHaveBeenCalledWith('https://kunwaranalytics.in/api/cron/business-reports',expect.objectContaining({method:'GET',redirect:'error',headers:expect.objectContaining({Authorization:'Bearer fixture-only'})}));
 });
 it('fails closed for missing secret, disabled website, invalid HTTP and malformed counters',async()=>{
  const fetchImpl=vi.fn(async()=>json({enabled:false}));
  await expect(runBusinessReportJob({enabled:'true',secret:'',fetchImpl})).rejects.toThrow('credential');
  expect(fetchImpl).not.toHaveBeenCalled();
  await expect(runBusinessReportJob({enabled:'true',secret:'fixture',fetchImpl})).rejects.toThrow('switch');
  await expect(runBusinessReportJob({enabled:'true',secret:'fixture',fetchImpl:async()=>json({},401)})).rejects.toThrow('HTTP 401');
  await expect(runBusinessReportJob({enabled:'true',secret:'fixture',fetchImpl:async()=>json({enabled:true,checked:4,created:4,skipped:0,errors:0})})).rejects.toThrow('counters');
 });
 it('marks any recorded worker error as partial',async()=>{
  expect(await runBusinessReportJob({enabled:'true',secret:'fixture',fetchImpl:async()=>json({enabled:true,checked:2,created:1,skipped:0,errors:1})})).toEqual({state:'partial',checked:2,created:1,skipped:0,errors:1});
 });
 it('reports email provider errors without exposing untrusted response fields',async()=>{
  const result=await runBusinessReportJob({enabled:'true',secret:'fixture',fetchImpl:async()=>json({enabled:true,checked:1,created:1,skipped:0,errors:0,notices:{enabled:true,accepted:0,skipped:0,errors:1,recipient:'private@example.test'}})});
  expect(result.state).toBe('partial');
  expect(JSON.stringify(result)).not.toContain('private@example.test');
 });
});
