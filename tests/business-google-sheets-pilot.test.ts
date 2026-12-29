import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
import {sealSheetCookie,sheetsPilotPolicy,verifiedSheetsPilotAccount} from '@/lib/business-google-sheets';
const mocks=vi.hoisted(()=>({currentUser:vi.fn(),findUser:vi.fn()}));
vi.mock('@/lib/auth-guards',()=>({getCurrentUser:mocks.currentUser}));
vi.mock('@/lib/prisma',()=>({prisma:{user:{findUnique:mocks.findUser}}}));
import {GET,POST} from '@/app/api/business-solutions/google-sheets/route';
const path='https://kunwaranalytics.in/api/business-solutions/google-sheets';
const email='pilot@example.com';
const verified={email,emailVerified:new Date('2026-01-01')};
function request(action?:string,search='',cookie?:string){
 return new NextRequest(path+search,action?{method:'POST',headers:{origin:'https://kunwaranalytics.in','Content-Type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify({action,sheet:'abcdefghijklmnopqrstu123',tab:'Invoices'})}:{headers:cookie?{cookie}:{}});
}
describe('Sheets OAuth testing audience guard',()=>{
 beforeEach(()=>{
  vi.stubEnv('GOOGLE_SHEETS_CONNECTOR_CLIENT_ID','fixture-only-client');vi.stubEnv('GOOGLE_SHEETS_CONNECTOR_CLIENT_SECRET','fixture-only-secret');vi.stubEnv('BUSINESS_CONNECTOR_SECRET','fixture-only-shared-secret-1234567');vi.stubEnv('BUSINESS_CONNECTOR_ORIGIN','https://kunwaranalytics.in');vi.stubEnv('GOOGLE_SHEETS_TEST_USERS',email);vi.stubEnv('GOOGLE_SHEETS_PUBLIC_APPROVED',undefined);
  mocks.currentUser.mockReset();mocks.findUser.mockReset();mocks.currentUser.mockResolvedValue({id:'pilot-user',email});mocks.findUser.mockResolvedValue(verified);
 });
 afterEach(()=>vi.unstubAllEnvs());
 it('requires exact case-normalized allowed email, verified DB identity, and session/account match; empty is closed, absent is unchanged',()=>{
  expect(sheetsPilotPolicy(undefined,undefined)).toMatchObject({pilotOnly:true,eligible:false});expect(sheetsPilotPolicy(undefined,undefined,undefined,true)).toMatchObject({pilotOnly:false,eligible:true});
  expect(sheetsPilotPolicy('',email,verified)).toMatchObject({pilotOnly:true,eligible:false});
  expect(sheetsPilotPolicy('*,bad',email,verified).eligible).toBe(false);
  expect(sheetsPilotPolicy('OTHER@example.com, PILOT@example.com','Pilot@example.com',verified).eligible).toBe(true);
  expect(sheetsPilotPolicy(email,'other@example.com',verified).eligible).toBe(false);
  expect(sheetsPilotPolicy(email,email,{...verified,emailVerified:null}).eligible).toBe(false);
  expect(sheetsPilotPolicy(email,email,{...verified,email:'other@example.com'}).eligible).toBe(false);
 });
 it('creates a verification update predicate only from a successful linked invited Google OIDC identity',()=>{
  const user={id:'pilot-user',email},account={provider:'google',type:'oidc',providerAccountId:'google-sub-123'},profile={email,email_verified:true,sub:'google-sub-123'};
  expect(verifiedSheetsPilotAccount(email,user,account,profile)).toEqual({id:'pilot-user',email:{equals:email,mode:'insensitive'},emailVerified:null,accounts:{some:{provider:'google',providerAccountId:'google-sub-123'}}});
  expect(verifiedSheetsPilotAccount(email,user,{...account,provider:'credentials'},profile)).toBeNull();
  expect(verifiedSheetsPilotAccount(email,user,account,{...profile,email_verified:false})).toBeNull();
  expect(verifiedSheetsPilotAccount(email,user,account,{...profile,email_verified:'true'})).toBeNull();
  expect(verifiedSheetsPilotAccount(email,user,account,{...profile,sub:'another-sub'})).toBeNull();
  expect(verifiedSheetsPilotAccount(email,user,account,{...profile,email:'another@example.com'})).toBeNull();
  expect(verifiedSheetsPilotAccount(undefined,user,account,profile)).toBeNull();
  expect(verifiedSheetsPilotAccount('other@example.com',user,account,profile)).toBeNull();
 });
 it('only verified allowlisted users see eligible status and may start OAuth',async()=>{
  const status=await GET(request());expect(await status.json()).toMatchObject({configured:true,signedIn:true,pilotOnly:true,eligible:true,connected:false});
  const start=await POST(request('connect'));expect(start.status).toBe(200);expect(new URL((await start.json()).url).origin).toBe('https://accounts.google.com');expect(start.cookies.get('__Host-kunwar-sheet-state')?.value).toBeTruthy();
  const noToken=await POST(request('import'));expect(noToken.status).toBe(401);
 });
 it('does not advertise connected state to ineligible users, denies connect/import and redirects callback without provider exchange',async()=>{
  // Existing cookie must not bypass changed pilot eligibility.
  mocks.findUser.mockResolvedValue({...verified,emailVerified:null});
  const encrypted=sealSheetCookie({userId:'pilot-user',kind:'access',token:'fixture',exp:Date.now()+180000},'fixture-only-shared-secret-1234567');
  const cookie='__Host-kunwar-sheet-access='+encrypted;
  const status=await GET(request(undefined,'',cookie));expect(await status.json()).toMatchObject({configured:true,pilotOnly:true,eligible:false,connected:false});
  expect((await POST(request('connect'))).status).toBe(403);
  expect((await POST(request('import','',cookie))).status).toBe(403);
  const callback=await GET(request(undefined,'?code=fixture&state=fixture',cookie));expect(callback.headers.get('location')).toContain('googleSheets=pilot');expect(callback.cookies.get('__Host-kunwar-sheet-access')?.maxAge).toBe(0);
  expect((await POST(request('disconnect','',cookie))).status).toBe(200);
 });
 it('denies other signed-in emails without database lookups, and fails closed if verification lookup fails',async()=>{
  mocks.currentUser.mockResolvedValue({id:'other',email:'other@example.com'});
  expect((await POST(request('connect'))).status).toBe(403);expect(mocks.findUser).not.toHaveBeenCalled();
  mocks.currentUser.mockResolvedValue({id:'pilot-user',email});mocks.findUser.mockRejectedValue(new Error('fixture failure'));
  expect((await POST(request('connect'))).status).toBe(403);
 });
 it('fails closed without pilot allowlist or explicit public approval, and shows setup-off when credentials are missing',async()=>{
  vi.stubEnv('GOOGLE_SHEETS_TEST_USERS',undefined);mocks.findUser.mockReset();
  expect((await POST(request('connect'))).status).toBe(403);expect(mocks.findUser).not.toHaveBeenCalled();vi.stubEnv('GOOGLE_SHEETS_PUBLIC_APPROVED','true');expect((await POST(request('connect'))).status).toBe(200);
  vi.stubEnv('GOOGLE_SHEETS_CONNECTOR_CLIENT_ID','');
  expect(await (await GET(request())).json()).toMatchObject({configured:false,pilotOnly:false,connected:false});
 });
});
