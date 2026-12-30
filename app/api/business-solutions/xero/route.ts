import {NextRequest,NextResponse} from 'next/server';
import {getCurrentUser} from '@/lib/auth-guards';
import {InputError} from '@/lib/business-intelligence';
import {randomState,sameState} from '@/lib/business-google-sheets';
import {authorizeXero,exchangeXero,xeroConnection,xeroOpenItems,disconnectXero,sealXeroCookie,openXeroCookie} from '@/lib/business-xero';
export const dynamic='force-dynamic';export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'},json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
const stateCookie='__Host-kunwar-xero-state',accessCookie='__Host-kunwar-xero-access',opts={httpOnly:true,secure:true,sameSite:'lax' as const,path:'/'};
const config=()=>({id:process.env.XERO_CONNECTOR_CLIENT_ID??'',secret:process.env.XERO_CONNECTOR_CLIENT_SECRET??'',key:process.env.BUSINESS_CONNECTOR_SECRET??'',origin:process.env.BUSINESS_CONNECTOR_ORIGIN??'https://kunwaranalytics.in',user:process.env.XERO_CONNECTOR_PILOT_USER_ID??'',name:process.env.XERO_CONNECTOR_PILOT_TENANT_NAME??'',tenant:process.env.XERO_CONNECTOR_PILOT_TENANT_ID});
const configured=(c:ReturnType<typeof config>)=>Boolean(c.id&&c.secret&&c.key.length>=32&&/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(c.origin)&&c.user&&c.name==='Demo Company (Global)'&&(!c.tenant||/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(c.tenant)));
const boundId=(c:ReturnType<typeof config>,userId:string)=>'xero:'+c.id+':'+c.name+':'+(c.tenant??'event-bound')+':'+userId;
const clear=(r:NextResponse)=>{r.cookies.set(stateCookie,'',{...opts,maxAge:0});r.cookies.set(accessCookie,'',{...opts,maxAge:0});return r;};
const redirect=(origin:string,status:string)=>NextResponse.redirect(origin+'/business-solutions/data-workbench?xero='+status,{headers});
export async function GET(req:NextRequest){
 const c=config(),user=await getCurrentUser(),ready=configured(c)&&req.nextUrl.origin===c.origin,eligible=ready&&Boolean(user?.id&&user.id===c.user),bound=user?.id?boundId(c,user.id):'';
 const grant=eligible?openXeroCookie(req.cookies.get(accessCookie)?.value,c.key,bound,'access'):null;
 if(req.nextUrl.searchParams.has('code')||req.nextUrl.searchParams.has('error')){
  const fail=()=>{const r=redirect(ready?c.origin:req.nextUrl.origin,'failed');r.cookies.set(stateCookie,'',{...opts,maxAge:0});return r;};
  const saved=eligible?openXeroCookie(req.cookies.get(stateCookie)?.value,c.key,bound,'state'):null,state=req.nextUrl.searchParams.get('state'),code=req.nextUrl.searchParams.get('code');
  if(!eligible||!saved||!state||!sameState(saved.state,state)||!code||code.length>2000||req.nextUrl.searchParams.has('error'))return fail();
  try{const g=await exchangeXero({clientId:c.id,clientSecret:c.secret,redirect:c.origin+'/api/business-solutions/xero',code});const demo=await xeroConnection(g.token,g.eventId,c.name,c.tenant);const r=redirect(c.origin,'connected');r.cookies.set(stateCookie,'',{...opts,maxAge:0});r.cookies.set(accessCookie,sealXeroCookie({kind:'access',userId:bound,exp:g.expiresAt,token:g.token,tenantId:demo.tenantId,connectionId:demo.connectionId},c.key),{...opts,maxAge:Math.max(1,Math.floor((g.expiresAt-Date.now())/1000))});return r;}catch{return fail();}
 }
 return json({configured:ready,signedIn:Boolean(user?.id),eligible,connected:Boolean(grant),organization:grant?c.name:null,pilotOnly:true});
}
export async function POST(req:NextRequest){
 const c=config(),user=await getCurrentUser();if(!user?.id)return json({error:'Sign in first.'},401);
 if(req.headers.get('origin')!==c.origin||req.nextUrl.origin!==c.origin)return json({error:'Same-site request required.'},403);
 if(!configured(c))return json({error:'Xero pilot setup required.'},503);
 if(user.id!==c.user)return json({error:'This account is not invited to the Xero demo pilot.'},403);
 const bound=boundId(c,user.id),grant=openXeroCookie(req.cookies.get(accessCookie)?.value,c.key,bound,'access');
 try{const text=await req.text();if(text.length>1000)return json({error:'Invalid request.'},413);
  const input=JSON.parse(text) as {action?:string;kind?:string;consent?:boolean};
  if(input.action==='disconnect'){const revoked=grant?await disconnectXero(grant.token,grant.connectionId):false;return clear(json({disconnected:true,revoked}));}
  if(input.action==='connect'){
   if(input.consent!==true)return json({error:'Confirm the read-only demo consent first.'},400);
   if(grant)return json({error:'Disconnect the current Xero session before reconnecting.'},400);
   const state=randomState(),r=json({url:authorizeXero(c.id,c.origin+'/api/business-solutions/xero',state)});
   r.cookies.set(stateCookie,sealXeroCookie({kind:'state',userId:bound,exp:Date.now()+300000,state},c.key),{...opts,maxAge:300});return r;
  }
  if(!grant)return json({error:'Connect Xero first.'},401);
  // The tenant is fixed in the encrypted server-side grant; callers cannot select any other organization.
  if(input.action==='import'&&(input.kind==='receivable'||input.kind==='payable')&&input.consent===true){
   const data=await xeroOpenItems({token:grant.token,tenantId:grant.tenantId,kind:input.kind,secret:c.key});return json({...data,name:'Xero demo '+input.kind+' '+data.asOf});
  }
  return json({error:'Invalid Xero pilot request.'},400);
 }catch(e){return json({error:e instanceof InputError?e.message:'Xero pilot request failed.'},400);}
}
