import {createCipheriv,createDecipheriv,createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {InputError,MAX_FILE_BYTES,MAX_ROWS} from './business-intelligence';
const SCOPE='https://www.googleapis.com/auth/spreadsheets.readonly';
const AUTH='https://accounts.google.com/o/oauth2/v2/auth',TOKEN='https://oauth2.googleapis.com/token';
type Payload={userId:string;exp:number;kind:'state'|'access';state?:string;verifier?:string;token?:string};
function key(secret:string){return createHash('sha256').update('kunwar-business-google-sheets-v1\0'+secret).digest();}
export function sealSheetCookie(value:Payload,secret:string){const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(secret),iv);const data=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64url');}
export function openSheetCookie(raw:string|undefined,secret:string,userId:string,kind:Payload['kind']):Payload|null{
 if(!raw||raw.length>4000)return null;try{const buf=Buffer.from(raw,'base64url');if(buf.length<29)return null;const d=createDecipheriv('aes-256-gcm',key(secret),buf.subarray(0,12));d.setAuthTag(buf.subarray(12,28));const p=JSON.parse(Buffer.concat([d.update(buf.subarray(28)),d.final()]).toString('utf8')) as Payload;return p.kind===kind&&p.userId===userId&&Number.isFinite(p.exp)&&p.exp>Date.now()?p:null;}catch{return null;}
}
export const randomState=()=>randomBytes(32).toString('base64url');
export function sameState(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
export function authorizeSheetURL(clientId:string,redirect:string,state:string,verifier:string){
 const u=new URL(AUTH);u.search=new URLSearchParams({client_id:clientId,redirect_uri:redirect,response_type:'code',scope:SCOPE,state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',access_type:'online',include_granted_scopes:'false',prompt:'consent'}).toString();return u.toString();
}
export async function exchangeSheetCode(input:{clientId:string;clientSecret:string;redirect:string;code:string;verifier:string},request:typeof fetch=fetch){
 const response=await request(TOKEN,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:input.clientId,client_secret:input.clientSecret,redirect_uri:input.redirect,code:input.code,code_verifier:input.verifier,grant_type:'authorization_code'}),signal:AbortSignal.timeout(10000),redirect:'error',cache:'no-store'});
 if(!response.ok)throw new InputError('Google authorization could not be completed.');
 const value=await response.json() as {access_token?:string;expires_in?:number;scope?:string};
 if(!value.access_token||value.access_token.length>2000||!Number.isFinite(value.expires_in)||!value.expires_in||value.expires_in<30||!value.scope?.split(' ').includes(SCOPE))throw new InputError('Google did not grant the requested spreadsheet access.');
 return {token:value.access_token,expiresAt:Date.now()+Math.min(value.expires_in,1800)*1000};
}
export function spreadsheetId(value:string){const clean=value.trim();if(/^[A-Za-z0-9_-]{20,160}$/.test(clean))return clean;try{const u=new URL(clean),m=/^\/spreadsheets\/d\/([A-Za-z0-9_-]{20,160})(?:\/|$)/.exec(u.pathname);if(u.protocol==='https:'&&u.hostname==='docs.google.com'&&m)return m[1];}catch{}throw new InputError('Enter a Google Sheets URL or spreadsheet ID.');}
function sheetRange(name:string){const trimmed=name.trim();if(!trimmed||trimmed.length>80||/[\x00-\x1f]/.test(trimmed))throw new InputError('Enter the exact worksheet tab name.');return "'"+trimmed.replace(/'/g,"''")+"'!A1:DP5002";}
export async function fetchSheetRows(token:string,sheet:string,tab:string,request:typeof fetch=fetch){
 const id=spreadsheetId(sheet),range=sheetRange(tab);
 const url='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id)+'/values/'+encodeURIComponent(range)+'?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING';
 const response=await request(url,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(15000),redirect:'error',cache:'no-store'});
 if(!response.ok)throw new InputError(response.status===401?'Google connection expired. Reconnect and retry.':response.status===403?'This Google account does not have permission to read that spreadsheet.':'Google worksheet could not be read.');
 if(!response.body)throw new InputError('Google returned no data.');const reader=response.body.getReader();let bytes=0;const chunks:Uint8Array[]=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>4_000_000){await reader.cancel();throw new InputError('Worksheet is too large. Export a smaller range.');}chunks.push(value);}}finally{reader.releaseLock();}
 const payload=JSON.parse(Buffer.concat(chunks).toString('utf8')) as {values?:unknown[][]};const rows=payload.values??[];
 if(!Array.isArray(rows)||rows.length<1||rows.length>MAX_ROWS+1)throw new InputError('Worksheet must have a header and at most 5,000 data rows.');
 const width=rows[0].length;if(width<1||width>120||rows.some(r=>!Array.isArray(r)||r.length>width))throw new InputError('Worksheet columns must match the header; at most 120.');
 const cell=(v:unknown)=>'"'+String(v??'').replace(/"/g,'""')+'"';
 const csv=rows.map(r=>Array.from({length:width},(_,i)=>cell(r[i])).join(',')).join('\r\n');
 if(Buffer.byteLength(csv,'utf8')>MAX_FILE_BYTES)throw new InputError('Worksheet exceeds the 2 MB workspace limit. Export a smaller sheet.');
 return csv;
}
