import {createHmac} from 'node:crypto';
import {describe,expect,it,vi} from 'vitest';
import {shopifyShop,shopifyAuthorizeURL,shopifyCallbackValid,shopifyExchange,shopifyCheck,shopifySnapshot,SHOPIFY_SCOPES} from '@/lib/business-shopify-connector';
import {calculateConnected,identifyDataset} from '@/lib/business-data-workbench';
const shop='pilot-dev.myshopify.com',secret='fixture-secret-only',now=new Date('2026-12-30T12:00:00Z');
const sign=(params:URLSearchParams)=>{params.set('hmac',createHmac('sha256',secret).update([...params.entries()].filter(([key])=>key!=='hmac').sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+'='+v).join('&')).digest('hex'));return params;};
const callback=()=>sign(new URLSearchParams({shop,code:'sample-code',state:'nonce',timestamp:String(now.valueOf()/1000),host:'c2hvcA'}));
const response=(data:unknown)=>new Response(JSON.stringify(data));
const node=(id='1')=>({id:'gid://shopify/Order/'+id,createdAt:'2026-12-20T12:00:00Z',cancelledAt:null,displayFinancialStatus:'PAID',totalPriceSet:{shopMoney:{amount:'125.00',currencyCode:'INR'}},totalRefundedSet:{shopMoney:{amount:'10.00',currencyCode:'INR'}},lineItems:{pageInfo:{hasNextPage:false},nodes:[{quantity:1},{quantity:2}]}});
const orderPage=(nodes:unknown[],more=false,endCursor:string|null=null)=>response({data:{orders:{nodes,pageInfo:{hasNextPage:more,endCursor}}}});
describe('Shopify provider boundaries and complete snapshots',()=>{
 it('accepts only canonical store subdomains and requests online read-only OAuth',()=>{
  expect(shopifyShop(shop)).toBe(shop);
  for(const bad of ['https://'+shop,'evil.myshopify.com.evil.test','localhost','a..myshopify.com','-a.myshopify.com','a.myshopify.com:555','a.myshopify.com@evil.test','A.myshopify.com','x.myshopify.com/path'])expect(shopifyShop(bad)).toBeNull();
  const url=new URL(shopifyAuthorizeURL(shop,'fixture','https://kunwaranalytics.in/api/business-solutions/shopify','nonce'));
  expect(url.origin).toBe('https://'+shop);expect(url.pathname).toBe('/admin/oauth/authorize');expect(url.searchParams.get('scope')).toBe(SHOPIFY_SCOPES);expect(url.searchParams.get('grant_options[]')).toBe('per-user');
 });
 it('validates signed callback, timestamp and unique parameters; rejects tampering and ambiguity',()=>{
  expect(shopifyCallbackValid(callback(),secret,now.valueOf())).toBe(true);
  const altered=callback();altered.set('shop','different.myshopify.com');expect(shopifyCallbackValid(altered,secret,now.valueOf())).toBe(false);
  const duplicate=callback();duplicate.append('state','nonce');expect(shopifyCallbackValid(duplicate,secret,now.valueOf())).toBe(false);
  expect(shopifyCallbackValid(callback(),secret,now.valueOf()+11*60000)).toBe(false);
  expect(shopifyCallbackValid(callback(),'wrong',now.valueOf())).toBe(false);
  const ambiguous=callback();ambiguous.set('state','a&b');sign(ambiguous);expect(shopifyCallbackValid(ambiguous,secret,now.valueOf())).toBe(false);
 });
 it('exchanges only signed-session codes for a bounded online read-only token', async()=>{
  const grant={access_token:'synthetic_token_12345',scope:SHOPIFY_SCOPES,associated_user_scope:'read_products,read_orders',associated_user:{id:1},expires_in:86400};
  const req=vi.fn(async(input:RequestInfo|URL,init?:RequestInit)=>{expect(String(input)).toBe('https://'+shop+'/admin/oauth/access_token');expect(init?.redirect).toBe('error');expect(init?.body?.toString()).not.toContain('password');return response(grant);});
  const data=await shopifyExchange({shop,clientId:'fixture',clientSecret:secret,code:'fixture-code'},req);expect(data.token).toBe(grant.access_token);expect(data.expiresAt-Date.now()).toBeLessThanOrEqual(1800000);
  for(const invalid of [{scope:'read_orders,read_products,write_products'},{associated_user_scope:'read_orders'},{expires_in:null},{associated_user:null},{refresh_token:'unexpected'}]){
   await expect(shopifyExchange({shop,clientId:'fixture',clientSecret:secret,code:'fixture-code'},async()=>response({...grant,...invalid}))).rejects.toThrow(/online read-only/);
  }
 });
 it('verifies exact store through a fixed GraphQL query',async()=>{
  const req=vi.fn(async(input:RequestInfo|URL,init?:RequestInit)=>{expect(String(input)).toMatch(new RegExp('^https://'+shop+'/admin/api/2026-10/graphql.json$'));expect(init?.method).toBe('POST');expect(JSON.parse(String(init?.body)).query).toBe('query KunwarShop { shop { myshopifyDomain } }');return response({data:{shop:{myshopifyDomain:shop}}});});
  expect(await shopifyCheck(shop,'fixture',req)).toBe(shop);
  await expect(shopifyCheck(shop,'fixture',async()=>response({data:{shop:{myshopifyDomain:'other.myshopify.com'}}}))).rejects.toThrow(/different store/);
 });
 it('uses fixed query and produces one order-level total per order across complete pages, connected to actual workbench calculation',async()=>{
  const transport=vi.fn(async(input:RequestInfo|URL,init?:RequestInit)=>{
   expect(String(input)).toContain(shop+'/admin/api/2026-10/graphql.json');
   const body=JSON.parse(String(init?.body));expect(body.query).toContain('query KunwarOrders');expect(body.query).not.toMatch(/mutation|email|shippingAddress|billingAddress|customer|transaction/i);expect(body.variables.query).toContain('created_at');
   return body.variables.after===null?orderPage([node()],true,'next'):orderPage([node('2')]);
  });
  const result=await shopifySnapshot(shop,'fixture','orders',transport,now);expect(transport).toHaveBeenCalledTimes(2);expect(result.count).toBe(2);expect(result.windowStart).toBe('2026-11-30');
  expect(identifyDataset(result.csv).compatibility.find(x=>x.id==='shopify_summary')?.missing).toEqual([]);
  const outcome=calculateConnected({shopify_summary:result.csv},'2026-11-30','2026-12-30');expect(outcome.errors).toEqual([]);
  expect(outcome.reports.find(x=>x.id==='shopify-export-review')?.rows).toEqual([['INR',2,250,20,230,0,0,6]]);
 });
 it('rejects incomplete, malformed, duplicate, partial/throttled and unsupported source orders',async()=>{
  for(const req of [
   async()=>orderPage([node()],true,'repeat'),
   async()=>orderPage([{...node(),lineItems:{pageInfo:{hasNextPage:true},nodes:[{quantity:1}]}}]),
   async()=>orderPage([{...node(),createdAt:'2026-01-01T12:00:00Z'}]),
   async()=>orderPage([{...node(),totalPriceSet:{shopMoney:{amount:'1.001',currencyCode:'INR'}}}]),
   async()=>response({errors:[{message:'restricted'}],data:{orders:{nodes:[],pageInfo:{hasNextPage:false}}}}),
   async()=>new Response('{}',{status:429})
  ])await expect(shopifySnapshot(shop,'fixture','orders',req,now)).rejects.toThrow();
  const cap=vi.fn(async()=>orderPage([node(String(cap.mock.calls.length))],true,'cursor'+cap.mock.calls.length));
  await expect(shopifySnapshot(shop,'fixture','orders',cap as typeof fetch,now)).rejects.toThrow(/cap/);
 });
 it('supports empty responses and a catalog report without customer contact details',async()=>{
  const empty=await shopifySnapshot(shop,'fixture','orders',async()=>orderPage([]),now);expect(empty.count).toBe(0);
  const req=vi.fn(async(input:RequestInfo|URL,init?:RequestInit)=>{expect(String(input)).toContain(shop+'/admin/api/2026-10/graphql.json');expect(JSON.parse(String(init?.body)).query).toContain('query KunwarProducts');return response({data:{products:{nodes:[{id:'gid://shopify/Product/11',title:'Fictional chair',status:'ACTIVE',updatedAt:'2026-12-01T00:00:00Z'}],pageInfo:{hasNextPage:false,endCursor:null}}}});});
  const catalog=await shopifySnapshot(shop,'fixture','products',req,now);expect(catalog.count).toBe(1);expect(identifyDataset(catalog.csv).compatibility.find(x=>x.id==='shopify_catalog')?.missing).toEqual([]);
  const report=calculateConnected({shopify_catalog:catalog.csv},'2026-12-01','2026-12-30');expect(report.errors).toEqual([]);expect(report.reports[0].rows).toEqual([['ACTIVE',1]]);
 });
});
