import {createCipheriv,createDecipheriv,createHash,createHmac,randomBytes} from 'node:crypto';
import {InputError} from './business-intelligence';
import {OPEN_RECEIVABLE_COLUMNS,OPEN_PAYABLE_COLUMNS} from './business-consolidation';
export const XERO_SCOPE='accounting.invoices.read';
const AUTH='https://login.xero.com/identity/connect/authorize',TOKEN='https://identity.xero.com/connect/token',API='https://api.xero.com';
const MAX_PAGES=5,PAGE_SIZE=100,COOKIE_LIMIT=3600;
const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v)?v.toLowerCase():null;
const object=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
const key=(secret:string)=>createHash('sha256').update('kunwar-xero-pilot-v1\0'+secret).digest();
export type XeroConnection={tenantId:string;connectionId:string;name:string};
type State={kind:'state';userId:string;exp:number;state:string};
type Access={kind:'access';userId:string;exp:number;token:string;tenantId:string;connectionId:string};
type Payload=State|Access;
export function sealXeroCookie(value:Payload,secret:string){
 const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key(secret),iv);
 const out=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()]);
 const sealed=Buffer.concat([iv,c.getAuthTag(),out]).toString('base64url');
 if(sealed.length>COOKIE_LIMIT)throw new InputError('The authorization is too large for a private browser session.');
 return sealed;
}
export function openXeroCookie(raw:string|undefined,secret:string,userId:string,kind:'state',now?:number):State|null;
export function openXeroCookie(raw:string|undefined,secret:string,userId:string,kind:'access',now?:number):Access|null;
export function openXeroCookie(raw:string|undefined,secret:string,userId:string,kind:Payload['kind'],now=Date.now()):Payload|null{
 if(!raw||raw.length>COOKIE_LIMIT||secret.length<32)return null;
 try{const b=Buffer.from(raw,'base64url');if(b.length<29)return null;const d=createDecipheriv('aes-256-gcm',key(secret),b.subarray(0,12));d.setAuthTag(b.subarray(12,28));
 const p=object(JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]).toString('utf8')));
 if(p.kind!==kind||p.userId!==userId||typeof p.exp!=='number'||!Number.isFinite(p.exp)||p.exp<=now)return null;
 if(kind==='state'&&typeof p.state==='string'&&p.state.length===43)return p as unknown as State;
 if(kind==='access'&&typeof p.token==='string'&&p.token.length<=2450&&uuid(p.tenantId)&&uuid(p.connectionId))return p as unknown as Access;
 return null;}catch{return null;}
}
export function authorizeXero(clientId:string,redirect:string,state:string){
 const u=new URL(AUTH);u.search=new URLSearchParams({response_type:'code',client_id:clientId,redirect_uri:redirect,scope:XERO_SCOPE,state}).toString();return u.toString();
}
async function readJson(res:Response,limit=4_000_000):Promise<unknown>{
 if(!res.ok)throw new InputError(res.status===401?'Xero session expired. Reconnect.':res.status===403?'Xero did not authorize this read.':res.status===429?'Xero API limit reached. Use an export or retry later.':'Xero request could not be completed.');
 if(!res.body)throw new InputError('Xero returned no data.');
 const reader=res.body.getReader(),parts:Uint8Array[]=[];let bytes=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>limit){await reader.cancel();throw new InputError('Xero result too large. Use file export.');}parts.push(value);}}
 finally{reader.releaseLock();}
 return JSON.parse(Buffer.concat(parts).toString('utf8')) as unknown;
}
export async function exchangeXero(input:{clientId:string;clientSecret:string;redirect:string;code:string},request:typeof fetch=fetch){
 const res=await request(TOKEN,{method:'POST',headers:{Authorization:'Basic '+Buffer.from(input.clientId+':'+input.clientSecret).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',code:input.code,redirect_uri:input.redirect}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
 const v=object(await readJson(res,32_000)),token=v.access_token;
 if(typeof token!=='string'||token.length>2450||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)||typeof v.expires_in!=='number'||!Number.isFinite(v.expires_in)||v.expires_in<30||v.refresh_token!==undefined)throw new InputError('Xero returned an unsupported authorization.');
 // The claim is used only to filter the Xero-authenticated connections request, never to authorize any local user.
 const claims=object(JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8')));
 const scopes=typeof v.scope==='string'?v.scope.split(/\s+/).filter(Boolean):Array.isArray(claims.scope)?claims.scope:typeof claims.scope==='string'?claims.scope.split(/\s+/).filter(Boolean):[];
 if(scopes.length!==1||scopes[0]!==XERO_SCOPE||claims.client_id!==input.clientId||!uuid(claims.authentication_event_id))throw new InputError('Xero did not grant only the requested invoice-read scope.');
 return {token,eventId:uuid(claims.authentication_event_id)!,expiresAt:Date.now()+Math.min(v.expires_in,1740)*1000};
}
/** Select exactly the invited organization from the latest provider-authorized event, never a browser-supplied tenant. */
export async function xeroConnection(token:string,eventId:string,expectedName:string,expectedTenant:string|undefined,request:typeof fetch=fetch):Promise<XeroConnection>{
 if(!uuid(eventId))throw new InputError('Invalid Xero authorization event.');
 const u=new URL(API+'/connections');u.searchParams.set('authEventId',eventId);
 const result=await readJson(await request(u,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)}),128_000);
 if(!Array.isArray(result)||result.length!==1)throw new InputError('Choose only the invited Xero demo company during authorization.');
 const r=object(result[0]),tenantId=uuid(r.tenantId),connectionId=uuid(r.id);
 if(!tenantId||!connectionId||uuid(r.authEventId)!==uuid(eventId)||r.tenantType!=='ORGANISATION'||r.tenantName!==expectedName||(expectedTenant&&tenantId!==uuid(expectedTenant)))throw new InputError('The authorized organization is not the invited Xero demo company.');
 return {tenantId,connectionId,name:expectedName};
}
export async function disconnectXero(token:string,connectionId:string,request:typeof fetch=fetch){
 if(!uuid(connectionId))return false;
 try{const response=await request(API+'/connections/'+connectionId,{method:'DELETE',headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});return response.ok||response.status===404;}catch{return false;}
}
const exactDate=(v:unknown)=>{
 const raw=typeof v==='string'?v:'',m=/^(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)?$/.exec(raw);
 if(!m||!Number.isFinite(Date.parse(m[1]))||new Date(m[1]).toISOString().slice(0,10)!==m[1])throw new InputError('A Xero invoice is missing an exact document or due date.');
 return m[1];
};
const csv=(rows:(string|number)[][])=>rows.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
/** Current open balances; pseudonymize the document and counterparty identifiers and discard all provider text. */
export async function xeroOpenItems(input:{token:string;tenantId:string;kind:'receivable'|'payable';secret:string},request:typeof fetch=fetch,asOf=new Date().toISOString().slice(0,10)){
 const tenant=uuid(input.tenantId);if(!tenant)throw new InputError('Invalid Xero tenant.');
 const type=input.kind==='receivable'?'ACCREC':'ACCPAY';
 const rows:(string|number)[][]=[Array.from(input.kind==='receivable'?OPEN_RECEIVABLE_COLUMNS:OPEN_PAYABLE_COLUMNS)];
 const seen=new Set<string>();let expectedCount=-1,pageCount=-1,total=0;
 const alias=(category:string,id:string)=>category+'-'+createHmac('sha256',input.secret).update(tenant+'\0'+category+'\0'+id).digest('hex').slice(0,24);
 for(let page=1;page<=MAX_PAGES;page++){
  const u=new URL(API+'/api.xro/2.0/Invoices');u.search=new URLSearchParams({where:'Type=="'+type+'"&&Status=="AUTHORISED"',summaryOnly:'true',page:String(page),pageSize:String(PAGE_SIZE),order:'InvoiceID ASC'}).toString();
  const p=object(await readJson(await request(u,{method:'GET',headers:{Authorization:'Bearer '+input.token,'xero-tenant-id':tenant,Accept:'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)})));
  const list=p.Invoices,pg=object(p.pagination);
  if(!Array.isArray(list)||list.length>PAGE_SIZE||pg.page!==page||pg.pageSize!==PAGE_SIZE||typeof pg.pageCount!=='number'||!Number.isSafeInteger(pg.pageCount)||pg.pageCount<0||pg.pageCount>MAX_PAGES||typeof pg.itemCount!=='number'||!Number.isSafeInteger(pg.itemCount)||pg.itemCount<0||pg.itemCount>PAGE_SIZE*MAX_PAGES)throw new InputError('Xero did not confirm a complete bounded result. Use a reconciled export.');
  if(page===1){expectedCount=pg.itemCount;pageCount=pg.pageCount;if(pageCount!==Math.ceil(expectedCount/PAGE_SIZE)&&!(expectedCount===0&&pageCount===1))throw new InputError('Xero pagination is inconsistent.');}
  if(pg.itemCount!==expectedCount||pg.pageCount!==pageCount||list.length!==Math.min(PAGE_SIZE,Math.max(0,expectedCount-total)))throw new InputError('Xero source changed during paging. Export a stable snapshot.');
  total+=list.length;
  for(const item of list){const r=object(item),id=uuid(r.InvoiceID),contact=uuid(object(r.Contact).ContactID);
   if(!id||seen.has(id)||r.Type!==type||r.Status!=='AUTHORISED')throw new InputError('Xero returned a duplicate or unexpected invoice. Use a stable export.');seen.add(id);
   const amount=r.AmountDue;if(typeof amount!=='number'||!Number.isFinite(amount)||amount<0||!Number.isSafeInteger(Math.round(amount*100))||Math.abs(amount*100-Math.round(amount*100))>1e-5)throw new InputError('Xero returned an invalid open balance.');
   if(amount===0)continue;
   const currency=r.CurrencyCode;if(typeof currency!=='string'||!/^[A-Z]{3}$/.test(currency)||!contact)throw new InputError('A Xero open invoice lacks currency or a counterparty ID.');
   const date=exactDate(r.DateString??r.Date),due=exactDate(r.DueDateString??r.DueDate);
   if(date>asOf||due<date)throw new InputError('Xero returned dates incompatible with the current snapshot.');
   rows.push([alias('invoice',id),alias('party',contact),date,due,amount.toFixed(2),currency,asOf]);
  }
  if(page>=pageCount){if(total!==expectedCount)throw new InputError('Xero pagination incomplete.');return {csv:csv(rows),count:rows.length-1,asOf};}
 }
 throw new InputError('Xero result exceeds 500 documents. Use full ledger export.');
}
