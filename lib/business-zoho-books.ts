import {InputError} from './business-intelligence';
import {OPEN_RECEIVABLE_COLUMNS,OPEN_PAYABLE_COLUMNS} from './business-consolidation';
export type ZohoRegion='IN'|'US';
export const zohoRegion=(value:string|undefined):ZohoRegion|null=>value==='IN'||value==='US'?value:null;
const domains=(region:ZohoRegion)=>region==='IN'?{account:'https://accounts.zoho.in',api:'https://www.zohoapis.in'}:{account:'https://accounts.zoho.com',api:'https://www.zohoapis.com'};
export const ZOHO_SCOPES='ZohoBooks.settings.READ,ZohoBooks.invoices.READ,ZohoBooks.bills.READ';
export function zohoAuthorizeURL(region:ZohoRegion,clientId:string,redirect:string,state:string){
 const url=new URL(domains(region).account+'/oauth/v2/auth');url.search=new URLSearchParams({scope:ZOHO_SCOPES,client_id:clientId,redirect_uri:redirect,response_type:'code',access_type:'online',state,prompt:'consent'}).toString();return url.toString();
}
export async function zohoExchange(input:{region:ZohoRegion;clientId:string;clientSecret:string;redirect:string;code:string},request:typeof fetch=fetch){
 const d=domains(input.region);const res=await request(d.account+'/oauth/v2/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',client_id:input.clientId,client_secret:input.clientSecret,redirect_uri:input.redirect,code:input.code}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
 const value=await res.json() as {access_token?:string;expires_in?:number;api_domain?:string};
 if(!res.ok||!value.access_token||value.access_token.length>2000||!value.expires_in||!Number.isFinite(value.expires_in)||value.expires_in<30||value.api_domain!==d.api)throw new InputError('Zoho authorization failed or the configured data center does not match.');
 return {token:value.access_token,expiresAt:Date.now()+Math.min(1800,value.expires_in)*1000};
}
async function zohoGET(region:ZohoRegion,token:string,path:'/organizations'|'/invoices'|'/bills',params:URLSearchParams,request:typeof fetch){
 const res=await request(domains(region).api+'/books/v3'+path+'?'+params.toString(),{headers:{Authorization:'Zoho-oauthtoken '+token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw new InputError(res.status===401?'Zoho connection expired. Reconnect.':res.status===429?'Zoho request limit reached. Use a file export.':'Zoho Books data could not be read.');
 if(!res.body)throw new InputError('Zoho returned an empty response.');const reader=res.body.getReader(),chunks:Uint8Array[]=[];let bytes=0;try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>4_000_000){await reader.cancel();throw new InputError('Zoho result too large. Use file export.');}chunks.push(value);}}finally{reader.releaseLock();}
 const value=JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string,unknown>;if(value.code!==0)throw new InputError('Zoho denied the requested read operation.');return value;
}
const record=(x:unknown)=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
const id=(value:unknown)=>{if(typeof value==='number'&&!Number.isSafeInteger(value))throw new InputError('Provider identifier cannot be represented safely.');const output=String(value??'');if(!/^\d{1,30}$/.test(output))throw new InputError('Invalid Zoho identifier.');return output;};
const date=(value:unknown)=>{const s=String(value??'');if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw new InputError('A Zoho document is missing a usable date. Review it or export the ledger.');return s;};
const rawCSV=(rows:(string|number)[][])=>rows.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
export async function zohoOrganizations(region:ZohoRegion,token:string,request:typeof fetch=fetch){
 const value=await zohoGET(region,token,'/organizations',new URLSearchParams(),request);if(!Array.isArray(value.organizations))throw new InputError('No valid organization list returned.');
 return value.organizations.slice(0,50).map(x=>{const r=record(x);return {id:id(r.organization_id),name:String(r.name??r.organization_name??'Organization').slice(0,100)};});
}
export async function zohoOpenItems(region:ZohoRegion,token:string,orgId:string,kind:'receivable'|'payable',request:typeof fetch=fetch,asOf=new Date().toISOString().slice(0,10)){
 id(orgId);const path=kind==='receivable'?'/invoices':'/bills',field=kind==='receivable'?'invoices':'bills';
 const rows:(string|number)[][]=[...(kind==='receivable'?[Array.from(OPEN_RECEIVABLE_COLUMNS)]:[Array.from(OPEN_PAYABLE_COLUMNS)])];const seen=new Set<string>();let complete=false,skipped=0;
 for(let page=1;page<=5;page++){
  const data=await zohoGET(region,token,path,new URLSearchParams({organization_id:orgId,page:String(page),per_page:'200'}),request);
  const items=data[field];if(!Array.isArray(items)||items.length>200)throw new InputError('Zoho result is not a supported paginated list.');
  for(const item of items){const r=record(item),status=String(r.status??'').toLowerCase();if(!status)throw new InputError('A Zoho document is missing payment status.');if(['draft','void','cancelled','deleted','pending_approval'].includes(status)){skipped++;continue;}
   const raw=r.balance;if(raw===null||raw===undefined||raw===''||!Number.isFinite(Number(raw))||Number(raw)<0)throw new InputError('A Zoho document is missing an exact valid open balance.');const balance=Number(raw);if(balance===0)continue;if(Math.abs(balance*100-Math.round(balance*100))>1e-5)throw new InputError('This snapshot contains amounts beyond two decimals; use a reconciled file export.');
   const reference=id(kind==='receivable'?r.invoice_id:r.bill_id),code=String(r.currency_code??'').toUpperCase(),party=String(kind==='receivable'?r.customer_name??'':r.vendor_name??'').trim();if(!/^[A-Z]{3}$/.test(code)||!party)throw new InputError('A Zoho document is missing a party or currency code.');
   if(seen.has(reference))throw new InputError('Duplicate Zoho document. Export a stable source snapshot.');seen.add(reference);rows.push([reference,party.slice(0,160),date(r.date),date(r.due_date),balance.toFixed(2),code,asOf]);
  }
  let pc=data.page_context;if(Array.isArray(pc))pc=pc[0];const more=record(pc).has_more_page;
  if(more===false){complete=true;break;}if(more!==true)throw new InputError('Zoho did not confirm pagination completeness. Use the full ledger export.');
 }
 if(!complete)throw new InputError('More than 1,000 source documents. Export the complete ledger instead of using a partial balance report.');
 const csv=rawCSV(rows);if(Buffer.byteLength(csv,'utf8')>2_000_000)throw new InputError('Open item data exceeds the workspace limit.');return {csv,count:rows.length-1,skipped,asOf};
}
