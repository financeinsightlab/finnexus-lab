import {NextRequest,NextResponse} from 'next/server';
import {getCurrentUser} from '@/lib/auth-guards';
import {InputError} from '@/lib/business-intelligence';
import {sameState,sealSheetCookie,openSheetCookie,randomState} from '@/lib/business-google-sheets';
import {shopifyShop,shopifyAuthorizeURL,shopifyCallbackValid,shopifyExchange,shopifyCheck,shopifySnapshot} from '@/lib/business-shopify-connector';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'};
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
const config=()=>({shop:shopifyShop(process.env.SHOPIFY_CONNECTOR_PILOT_SHOP),pilotId:process.env.SHOPIFY_CONNECTOR_PILOT_USER_ID?.trim(),id:process.env.SHOPIFY_CONNECTOR_CLIENT_ID??'',secret:process.env.SHOPIFY_CONNECTOR_CLIENT_SECRET??'',key:process.env.BUSINESS_CONNECTOR_SECRET??'',origin:process.env.BUSINESS_CONNECTOR_ORIGIN??'https://kunwaranalytics.in'});
const configured=(c:ReturnType<typeof config>)=>Boolean(c.shop&&c.pilotId&&c.id&&c.secret&&c.key.length>=32&&/^https:\/\/[a-zA-Z0-9.-]+(?::[0-9]+)?$/.test(c.origin));
const stateCookie='__Host-kunwar-shopify-state',accessCookie='__Host-kunwar-shopify-access',opts={httpOnly:true,secure:true,sameSite:'lax' as const,path:'/'};
const workbench=(origin:string,status:string)=>NextResponse.redirect(origin+'/business-solutions/data-workbench?shopify='+status,{headers});
export async function GET(req:NextRequest){
 const c=config(),user=await getCurrentUser(),ready=configured(c)&&req.nextUrl.origin===c.origin;
 const eligible=Boolean(ready&&user?.id&&user.id===c.pilotId),bound=eligible?'shopify:'+c.shop+':'+user!.id:'';
 if(req.nextUrl.searchParams.has('code')||req.nextUrl.searchParams.has('error')||req.nextUrl.searchParams.has('hmac')){
  if(!ready)return json({error:'Shopify pilot unavailable.'},503);
  const fail=()=>{const r=workbench(c.origin,'failed');r.cookies.set(stateCookie,'',{...opts,maxAge:0});return r;};
  const p=req.nextUrl.searchParams,nonce=p.get('state'),code=p.get('code');
  if(!bound||!c.shop||!eligible||p.has('error')||!nonce||!code||code.length>2000||p.get('shop')!==c.shop||!shopifyCallbackValid(p,c.secret))return fail();
  const saved=openSheetCookie(req.cookies.get(stateCookie)?.value,c.key,bound,'state');
  if(!saved?.state||!sameState(nonce,saved.state))return fail();
  try{
   const grant=await shopifyExchange({shop:c.shop,clientId:c.id,clientSecret:c.secret,code});
   const r=workbench(c.origin,'connected');r.cookies.set(stateCookie,'',{...opts,maxAge:0});r.cookies.set(accessCookie,sealSheetCookie({userId:bound,kind:'access',exp:grant.expiresAt,token:grant.token},c.key),{...opts,maxAge:Math.max(1,Math.floor((grant.expiresAt-Date.now())/1000))});return r;
  }catch{return fail();}
 }
 return json({configured:ready,signedIn:Boolean(user?.id),pilotOnly:true,eligible,shop:eligible?c.shop:null,connected:Boolean(bound&&openSheetCookie(req.cookies.get(accessCookie)?.value,c.key,bound,'access'))});
}
export async function POST(req:NextRequest){
 const c=config(),user=await getCurrentUser();
 if(!user?.id)return json({error:'Sign in first.'},401);
 if(req.headers.get('origin')!==c.origin||req.nextUrl.origin!==c.origin)return json({error:'Same-site request required.'},403);
 try{
  const body=await req.text();if(body.length>1000)return json({error:'Invalid request.'},413);
  const input=JSON.parse(body) as {action?:string;kind?:string;consent?:boolean};
  if(input.action==='disconnect'){const r=json({disconnected:true});r.cookies.set(accessCookie,'',{...opts,maxAge:0});r.cookies.set(stateCookie,'',{...opts,maxAge:0});return r;}
  if(!configured(c)||!c.shop)return json({error:'Shopify pilot setup required.'},503);
  if(user.id!==c.pilotId)return json({error:'Shopify is limited to the invited pilot account. Use a native CSV export.'},403);
  const bound='shopify:'+c.shop+':'+user.id;
  if(input.action==='connect'){
   if(input.consent!==true)return json({error:'Confirm the authorized read-only pilot first.'},400);
   const state=randomState(),r=json({url:shopifyAuthorizeURL(c.shop,c.id,c.origin+'/api/business-solutions/shopify',state)});
   r.cookies.set(stateCookie,sealSheetCookie({kind:'state',userId:bound,state,exp:Date.now()+10*60000},c.key),{...opts,maxAge:600});
   r.cookies.set(accessCookie,'',{...opts,maxAge:0});return r;
  }
  const grant=openSheetCookie(req.cookies.get(accessCookie)?.value,c.key,bound,'access');if(!grant?.token)return json({error:'Connect Shopify first.'},401);
  if(input.action==='check')return json({shop:await shopifyCheck(c.shop,grant.token)});
  if(input.action==='import'&&(input.kind==='orders'||input.kind==='products')){
   if(input.consent!==true)return json({error:'Confirm this import of authorized data.'},400);
   const data=await shopifySnapshot(c.shop,grant.token,input.kind);
   return json({...data,name:'Shopify pilot · '+input.kind+' · '+data.asOf});
  }
  return json({error:'Invalid Shopify request.'},400);
 }catch(e){return json({error:e instanceof InputError?e.message:'Shopify connector request failed.'},400);}
}
