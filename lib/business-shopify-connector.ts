import {createHmac,timingSafeEqual} from 'node:crypto';
import {InputError,MAX_FILE_BYTES} from './business-intelligence';
import {SHOPIFY_SUMMARY_COLUMNS,SHOPIFY_CATALOG_COLUMNS,summarizeShopifyOrders,summarizeShopifyCatalog} from './business-shopify-export';

export const SHOPIFY_SCOPES = 'read_orders,read_products';
export const SHOPIFY_API_VERSION = '2026-10';
const scopeSet = new Set(SHOPIFY_SCOPES.split(','));
const shopPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/;
export function shopifyShop(value: unknown): string | null {
 return typeof value === 'string' && shopPattern.test(value) ? value : null;
}
function shopOrigin(shop:string) {
 if(!shopifyShop(shop)) throw new InputError('Invalid canonical Shopify store domain.');
 return 'https://'+shop;
}
export function shopifyAuthorizeURL(shop:string,clientId:string,redirect:string,state:string) {
 const url=new URL(shopOrigin(shop)+'/admin/oauth/authorize');
 url.search=new URLSearchParams({client_id:clientId,scope:SHOPIFY_SCOPES,redirect_uri:redirect,state,'grant_options[]':'per-user'}).toString();
 return url.toString();
}
/** Shopify signs the decoded, sorted callback parameters (excluding hmac). Reject duplicates and
 * delimiter ambiguity before comparing; this is NOT a webhook signature. */
export function shopifyCallbackValid(params:URLSearchParams,secret:string,now=Date.now()){
 const hmac=params.get('hmac'),timestamp=params.get('timestamp');
 if(!hmac||!/^([a-f0-9]{64})$/.test(hmac)||!timestamp||!/^\d{10}$/.test(timestamp)||Math.abs(now-Number(timestamp)*1000)>10*60000)return false;
 const keys=[...params.keys()];if(new Set(keys).size!==keys.length||keys.length>12)return false;
 if([...params].some(([key,value])=>!/^[a-z_]+$/.test(key)||/[\x00-\x1f&]/.test(value)||value.length>2000))return false;
 const message=keys.filter(key=>key!=='hmac').sort().map(key=>key+'='+params.get(key)).join('&');
 const digest=createHmac('sha256',secret).update(message).digest();return timingSafeEqual(digest,Buffer.from(hmac,'hex'));
}
function object(value:unknown):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new InputError('Shopify returned an unexpected data shape.');
 return value as Record<string,unknown>;
}
async function boundedJSON(res:Response,max=2_000_000){
 if(!res.ok)throw new InputError(res.status===401?'Shopify session expired. Reconnect.':res.status===403?'Shopify denied the read permission. Review the pilot grant.':res.status===429?'Shopify rate limit reached. Try again later or use a file export.':'Shopify request failed.');
 if(!res.body)throw new InputError('Shopify returned an empty response.');
 const reader=res.body.getReader(),chunks:Uint8Array[]=[];let count=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>max){await reader.cancel();throw new InputError('Shopify response exceeds the snapshot limit. Use a file export.');}chunks.push(value);}}finally{reader.releaseLock();}
 return object(JSON.parse(Buffer.concat(chunks).toString('utf8')));
}
function exactScopes(value:unknown){
 if(typeof value!=='string')return false;
 const scopes=value.split(',').map(x=>x.trim());
 return scopes.length===scopeSet.size&&new Set(scopes).size===scopeSet.size&&scopes.every(x=>scopeSet.has(x));
}
export async function shopifyExchange(input:{shop:string;clientId:string;clientSecret:string;code:string},request:typeof fetch=fetch){
 const res=await request(shopOrigin(input.shop)+'/admin/oauth/access_token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body:new URLSearchParams({client_id:input.clientId,client_secret:input.clientSecret,code:input.code}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 const data=await boundedJSON(res,100_000);
 // Online staff-scoped access only; never accept an offline or unexpectedly broad grant.
 if(typeof data.access_token!=='string'||!/^[A-Za-z0-9_-]{10,1000}$/.test(data.access_token)||!exactScopes(data.scope)||!exactScopes(data.associated_user_scope)||!data.associated_user||typeof data.expires_in!=='number'||!Number.isFinite(data.expires_in)||data.expires_in<30||data.refresh_token!==undefined)throw new InputError('Shopify did not grant the requested online read-only scopes.');
 return {token:data.access_token,expiresAt:Date.now()+Math.min(1800,data.expires_in)*1000};
}
const ORDER_QUERY=`query KunwarOrders($after:String,$query:String!) {
 orders(first: 10, after:$after, query:$query, sortKey:CREATED_AT) {
  pageInfo { hasNextPage endCursor }
  nodes { id createdAt cancelledAt displayFinancialStatus totalPriceSet { shopMoney { amount currencyCode } } totalRefundedSet { shopMoney { amount currencyCode } } lineItems(first:30) { pageInfo { hasNextPage } nodes { quantity } } }
 }
}`;
const PRODUCT_QUERY=`query KunwarProducts($after:String) {
 products(first:50,after:$after) { pageInfo {hasNextPage endCursor} nodes {id title status updatedAt} }
}`;
const CHECK_QUERY='query KunwarShop { shop { myshopifyDomain } }';
async function graph(shop:string,token:string,query:string,variables:Record<string,unknown>,request:typeof fetch){
 const res=await request(shopOrigin(shop)+'/admin/api/'+SHOPIFY_API_VERSION+'/graphql.json',{method:'POST',headers:{'Content-Type':'application/json','X-Shopify-Access-Token':token},body:JSON.stringify({query,variables}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
 const payload=await boundedJSON(res);
 // A GraphQL response with errors can contain partial or redacted financial data. Never import it.
 if(payload.errors!==undefined&&(!Array.isArray(payload.errors)||payload.errors.length>0))throw new InputError('Shopify returned an incomplete or restricted result. Review app permissions or export the complete source.');
 return object(payload.data);
}
export async function shopifyCheck(shop:string,token:string,request:typeof fetch=fetch){
 const data=await graph(shop,token,CHECK_QUERY,{},request);
 if(object(data.shop).myshopifyDomain!==shop)throw new InputError('Shopify returned a different store. Reconnect.');
 return shop;
}
const date=(value:unknown)=>{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(value)||!Number.isFinite(Date.parse(value)))throw new InputError('Shopify returned an invalid date.');
 return new Date(value).toISOString().slice(0,10);
};
const gid=(value:unknown,kind:'Order'|'Product')=>{
 if(typeof value!=='string'||!new RegExp('^gid://shopify/'+kind+'/[0-9]{1,30}$').test(value))throw new InputError('Shopify returned an invalid identifier.');
 return value;
};
const decimal=(value:unknown)=>{
 if(typeof value!=='string'||!/^\d{1,9}(?:\.\d{1,2})?$/.test(value))throw new InputError('Shopify returned an amount outside supported two-decimal precision. Use a reconciled export.');
 return value;
};
const money=(value:unknown)=>{const m=object(object(value).shopMoney);if(typeof m.currencyCode!=='string'||!/^[A-Z]{3}$/.test(m.currencyCode))throw new InputError('Shopify did not return a valid store currency.');return {amount:decimal(m.amount),currency:m.currencyCode};};
const productTitle=(value:unknown)=>{
 if(typeof value!=='string'||!value.trim()||value.length>300||/[\x00-\x1f]/.test(value))throw new InputError('Shopify returned an invalid product title.');
 return value;
};
function status(value:unknown){
 if(typeof value!=='string'||!/^[A-Z_]{1,40}$/.test(value))throw new InputError('Shopify returned an invalid status.');
 return value;
}
function serialize(rows:(string|number)[][]){
 const csv=rows.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
 if(Buffer.byteLength(csv,'utf8')>MAX_FILE_BYTES)throw new InputError('Snapshot exceeds the workspace file-size limit.');
 return csv;
}
export type ShopifySnapshotKind='orders'|'products';
/** Strict bounded snapshots; no customer, address, payment-card, or contact fields requested.
 * The order window is 30 days, comfortably within Shopify's default read_orders 60-day limit.
 * Complete pages only; larger or incomplete results explicitly fall back to exports. */
export async function shopifySnapshot(shop:string,token:string,kind:ShopifySnapshotKind,request:typeof fetch=fetch,now=new Date()){
 const orders=kind==='orders',connection=orders?'orders':'products';
 const rows:(string|number)[][]=[Array.from(orders?SHOPIFY_SUMMARY_COLUMNS:SHOPIFY_CATALOG_COLUMNS)];
 const seen=new Set<string>(),cursors=new Set<string>();
 let after:string|null=null,complete=false;const deadline=Date.now()+25_000;
 const windowEnd=now.toISOString(),windowStart=new Date(now.getTime()-30*86400000).toISOString();
 for(let page=0;page<5;page++){
  if(Date.now()>deadline)throw new InputError('Shopify snapshot timed out. Use a full export.');
  const data=await graph(shop,token,orders?ORDER_QUERY:PRODUCT_QUERY,orders?{after,query:`created_at:>='${windowStart}' created_at:<='${windowEnd}'`}:{after},request);
  const list=object(data[connection]),pi=object(list.pageInfo);
  if(!Array.isArray(list.nodes)||list.nodes.length>(orders?10:50)||typeof pi.hasNextPage!=='boolean')throw new InputError('Shopify did not confirm complete pagination.');
  for(const item of list.nodes){
   const node=object(item),ref=gid(node.id,orders?'Order':'Product');if(seen.has(ref))throw new InputError('Duplicate Shopify record. Use a stable source export.');seen.add(ref);
   if(orders){
    if(typeof node.createdAt!=='string'||Date.parse(node.createdAt)<Date.parse(windowStart)||Date.parse(node.createdAt)>Date.parse(windowEnd))throw new InputError('Shopify order fell outside the requested snapshot window.');
    const total=money(node.totalPriceSet),refund=money(node.totalRefundedSet);if(total.currency!==refund.currency)throw new InputError('Order and refund currencies differ. Use reconciled exports.');
    const items=object(node.lineItems),itemPage=object(items.pageInfo);
    if(itemPage.hasNextPage!==false||!Array.isArray(items.nodes)||items.nodes.length<1||items.nodes.length>30)throw new InputError('An order has incomplete line items. Use the full native order export.');
    let quantity=0;for(const line of items.nodes){const q=object(line).quantity;if(typeof q!=='number'||!Number.isInteger(q)||q<0||q>999999)throw new InputError('Shopify returned an invalid line quantity.');quantity+=q;}
    if(node.cancelledAt!==null)date(node.cancelledAt);
    rows.push([ref,total.currency,status(node.displayFinancialStatus).toLowerCase(),date(node.createdAt),total.amount,refund.amount,items.nodes.length,quantity,node.cancelledAt===null?'not marked':'marked']);
   }else rows.push([ref,productTitle(node.title),status(node.status),date(node.updatedAt)]);
  }
  if(!pi.hasNextPage){complete=true;break;}
  if(!list.nodes.length||typeof pi.endCursor!=='string'||!pi.endCursor||pi.endCursor.length>1000||cursors.has(pi.endCursor))throw new InputError('Shopify pagination cursor is missing or repeated.');
  after=pi.endCursor;cursors.add(after);
 }
 if(!complete)throw new InputError('Shopify source exceeds the pilot snapshot cap (50 orders or 250 products). Use the complete native export.');
 const csv=serialize(rows);
 if(seen.size){if(orders)summarizeShopifyOrders(csv);else summarizeShopifyCatalog(csv);}
 return {csv,count:seen.size,asOf:windowEnd.slice(0,10),windowStart:orders?windowStart.slice(0,10):null};
}
