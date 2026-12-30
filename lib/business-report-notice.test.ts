import {describe,it,expect,vi} from 'vitest';
import {REPORT_EMAIL_CONSENT,verifiedReportRecipient,canSendReportNotice,genericReportEmail,sendGenericReportEmail} from './business-report-notice';
const user={email:'owner@example.test',emailVerified:new Date('2026-12-01')};
const authorization={recipient:user.email,scheduleRecipient:user.email,consent:REPORT_EMAIL_CONSENT,enabled:true,role:'OWNER',user};
describe('private report ready notices',()=>{
 it('requires verified current account, current consent and owner/admin membership',()=>{
  expect(verifiedReportRecipient(user)).toBe(user.email);
  expect(verifiedReportRecipient({...user,emailVerified:null})).toBeNull();
  expect(canSendReportNotice(authorization)).toBe(true);
  for(const change of [{enabled:false},{role:'MEMBER'},{consent:null},{scheduleRecipient:'changed@example.test'},{user:{...user,email:'changed@example.test'}},{user:{...user,emailVerified:null}}])
   expect(canSendReportNotice({...authorization,...change})).toBe(false);
 });
 it('contains only a generic authenticated link, no report label, values or attachments',()=>{
  const payload=genericReportEmail(user.email);expect(payload.to).toEqual([user.email]);expect(payload.from).toBe('Kunwar Analytics Reports <reports@notify.kunwaranalytics.in>');expect(Object.keys(payload).sort()).toEqual(['from','subject','text','to']);
  expect(payload.text).toContain('https://kunwaranalytics.in/business-solutions/data-workbench');
  expect(()=>genericReportEmail('invalid')).toThrow();
 });
 it('uses a fixed provider endpoint and a stable per-report idempotency token',async()=>{
  const mock=vi.fn(async()=>new Response(JSON.stringify({id:'fixture'}),{status:200}));
  expect(await sendGenericReportEmail({recipient:user.email,snapshotId:'snapshot1',apiKey:'fixture',fetchImpl:mock})).toMatchObject({accepted:true});
  expect(mock).toHaveBeenCalledWith('https://api.resend.com/emails',expect.objectContaining({redirect:'error',headers:expect.objectContaining({'Idempotency-Key':'report-ready/snapshot1'})}));
 });
 it('distinguishes transient failure from permanent rejection and nonconfirmation',async()=>{
  for(const [status,retryable] of [[429,true],[503,true],[400,false]] as const)expect(await sendGenericReportEmail({recipient:user.email,snapshotId:'snapshot1',apiKey:'fixture',fetchImpl:async()=>new Response('',{status})})).toEqual({accepted:false,retryable});
  expect(await sendGenericReportEmail({recipient:user.email,snapshotId:'snapshot1',apiKey:'fixture',fetchImpl:async()=>new Response('{}',{status:200})})).toEqual({accepted:false,retryable:true});
 });
});
