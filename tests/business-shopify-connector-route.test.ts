import {createHmac} from 'node:crypto';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
import {openSheetCookie,sealSheetCookie} from '@/lib/business-google-sheets';
const mocks=vi.hoisted(()=>({current:vi.fn()}));
vi.mock('@/lib/auth-guards',()=>({getCurrentUser:mocks.current}));
import {GET,POST} from '@/app/api/business-solutions/shopify/route';
const origin='https://kunwaranalytics.in',path=origin+'/api/business-solutions/shopify',key='fixture-shared-cookie-key-123456789',clientSecret='fixture-provider-secret',shop='pilot-dev.myshopify.com',user='pilot-user',bound='shopify:'+shop+':'+user;
const req=(action?:string,cookie?:string,from=origin,body:Record<string,unknown>={})=>new NextRequest(path,action?{method:'POST',headers:{origin:from,'Content-Type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify({action,...body})}:{headers:cookie?{cookie}:{}});
const cookie=(id=bound,exp=Date.now()+100000)=>'__Host-kunwar-shopify-access='+sealSheetCookie({userId:id,kind:'access',exp,token:'synthetic_token_12345'},key);
function callback(state:string,actualShop=shop){
 const p=new URLSearchParams({shop:actualShop,code:'synthetic-code',state,timestamp:String(Math.floor(Date.now()/1000)),host:'ZXhhbXBsZQ'});
 p.set('hmac',createHmac('sha256',clientSecret).update([...p.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([a,b])=>a+'='+b).join('&')).digest('hex'));return p;
}
describe('Shopify connector route: pilot, consent, OAuth and isolation',()=>{
 beforeEach(()=>{vi.stubEnv('SHOPIFY_CONNECTOR_CLIENT_ID','fixture-client');vi.stubEnv('SHOPIFY_CONNECTOR_CLIENT_SECRET',clientSecret);vi.stubEnv('SHOPIFY_CONNECTOR_PILOT_SHOP',shop);vi.stubEnv('SHOPIFY_CONNECTOR_PILOT_USER_ID',user);vi.stubEnv('BUSINESS_CONNECTOR_ORIGIN',origin);vi.stubEnv('BUSINESS_CONNECTOR_SECRET',key);mocks.current.mockReset();mocks.current.mockResolvedValue({id:user});});
 afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
 it('fails closed for unconfigured, unauthorized, cross-origin, expired and foreign-user cookies without provider requests',async()=>{
  const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
  expect(await (await GET(req())).json()).toEqual({configured:true,signedIn:true,pilotOnly:true,eligible:true,shop,connected:false});
  expect((await POST(req('check',cookie(),'https://bad.invalid'))).status).toBe(403);
  expect((await POST(req('check',cookie('shopify:'+shop+':other')))).status).toBe(401);
  expect((await POST(req('check',cookie('shopify:other.myshopify.com:'+user)))).status).toBe(401);
  expect((await POST(req('check',cookie(bound,Date.now()-1000)))).status).toBe(401);
  mocks.current.mockResolvedValue({id:'other'});
  expect((await POST(req('check',cookie()))).status).toBe(403);expect((await (await GET(req(undefined,cookie()))).json()).shop).toBeNull();
  mocks.current.mockResolvedValue(null);expect((await POST(req('check',cookie()))).status).toBe(401);
  mocks.current.mockResolvedValue({id:user});vi.stubEnv('SHOPIFY_CONNECTOR_PILOT_SHOP','evil.test');expect((await POST(req('connect',undefined,origin,{consent:true}))).status).toBe(503);
  expect(fetcher).not.toHaveBeenCalled();
 });
 it('requires explicit consent for connect/import, and validates signed callback with matching encrypted nonce before exchanging',async()=>{
  const fetcher=vi.fn(async()=>new Response(JSON.stringify({access_token:'synthetic_token_12345',scope:'read_orders,read_products',associated_user_scope:'read_orders,read_products',associated_user:{id:1},expires_in:3600})));vi.stubGlobal('fetch',fetcher);
  expect((await POST(req('connect'))).status).toBe(400);expect((await POST(req('import',cookie(),origin,{kind:'orders'}))).status).toBe(400);
  const connect=await POST(req('connect',undefined,origin,{consent:true}));expect(connect.status).toBe(200);const data=await connect.json(),nonce=new URL(data.url).searchParams.get('state')!;
  const stateCookie=connect.cookies.get('__Host-kunwar-shopify-state')!;expect(stateCookie.httpOnly).toBe(true);expect(stateCookie.secure).toBe(true);expect(stateCookie.sameSite).toBe('lax');
  const signed='__Host-kunwar-shopify-state='+stateCookie.value;
  const cb=(params:URLSearchParams,cookieHeader=signed)=>new NextRequest(path+'?'+params.toString(),{headers:{cookie:cookieHeader}});
  expect((await GET(cb(callback('incorrect')))).headers.get('location')).toContain('shopify=failed');
  expect((await GET(cb(callback(nonce,'other.myshopify.com')))).headers.get('location')).toContain('shopify=failed');
  const altered=callback(nonce);altered.set('code','tampered');expect((await GET(cb(altered))).headers.get('location')).toContain('shopify=failed');
  expect(fetcher).not.toHaveBeenCalled();
  const success=await GET(cb(callback(nonce)));expect(success.headers.get('location')).toContain('shopify=connected');expect(fetcher).toHaveBeenCalledTimes(1);
  const grant=success.cookies.get('__Host-kunwar-shopify-access')!;expect(grant.httpOnly).toBe(true);expect(openSheetCookie(grant.value,key,bound,'access')?.token).toBe('synthetic_token_12345');expect(success.cookies.get('__Host-kunwar-shopify-state')?.maxAge).toBe(0);
  const cleared=await POST(req('disconnect',cookie()));expect(cleared.cookies.get('__Host-kunwar-shopify-access')?.maxAge).toBe(0);
 });
 it('imports only fixed provider data for the bound store and responds private/no-store',async()=>{
  const fetcher=vi.fn(async(input:RequestInfo|URL,init?:RequestInit)=>{expect(String(input)).toBe('https://'+shop+'/admin/api/2026-10/graphql.json');expect(init?.redirect).toBe('error');return new Response(JSON.stringify({data:{products:{nodes:[{id:'gid://shopify/Product/1',title:'Pilot sample',status:'ACTIVE',updatedAt:'2026-12-01T00:00:00Z'}],pageInfo:{hasNextPage:false}}}}));});vi.stubGlobal('fetch',fetcher);
  const result=await POST(req('import',cookie(),origin,{kind:'products',consent:true,shop:'attacker.test'}));expect(result.status).toBe(200);expect(result.headers.get('Cache-Control')).toBe('private, no-store');expect((await result.json()).csv).toContain('Pilot sample');expect(fetcher).toHaveBeenCalledTimes(1);
 });
});
