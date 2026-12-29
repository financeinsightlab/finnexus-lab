import {NextRequest,NextResponse} from 'next/server';
import {getCurrentUser} from '@/lib/auth-guards';
import {InputError} from '@/lib/business-intelligence';
import {sameState,sealSheetCookie,openSheetCookie,randomState} from '@/lib/business-google-sheets';
import {zohoRegion,zohoAuthorizeURL,zohoExchange,zohoOrganizations,zohoOpenItems} from '@/lib/business-zoho-books';
export const dynamic='force-dynamic';export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'},json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
const config=()=>({region:zohoRegion(process.env.ZOHO_BOOKS_CONNECTOR_REGION),id:process.env.ZOHO_BOOKS_CONNECTOR_CLIENT_ID??'',secret:process.env.ZOHO_BOOKS_CONNECTOR_CLIENT_SECRET??'',key:process.env.BUSINESS_CONNECTOR_SECRET??'',origin:process.env.BUSINESS_CONNECTOR_ORIGIN??'https://kunwaranalytics.in'});
const configured=(c:ReturnType<typeof config>)=>Boolean(c.region&&c.id&&c.secret&&c.key.length>=32&&/^https:\/\/[^/]+$/.test(c.origin));
const stateCookie='__Host-kunwar-zoho-state',accessCookie='__Host-kunwar-zoho-access',opts={httpOnly:true,secure:true,sameSite:'lax' as const,path:'/'};
const redirect=(origin:string,status:string)=>NextResponse.redirect(origin+'/business-solutions/data-workbench?zohoBooks='+status,{headers});
export async function GET(req:NextRequest){
 const c=config(),user=await getCurrentUser(),bound=user?.id?'zoho:'+c.region+':'+user.id:'';
 if(req.nextUrl.searchParams.has('code')||req.nextUrl.searchParams.has('error')){
  const fail=()=>{const r=redirect(c.origin,'failed');r.cookies.set(stateCookie,'',{...opts,maxAge:0});return r;};
  if(!bound||!c.region||!configured(c)||req.nextUrl.origin!==c.origin||req.nextUrl.searchParams.has('error'))return fail();
  const saved=openSheetCookie(req.cookies.get(stateCookie)?.value,c.key,bound,'state'),state=req.nextUrl.searchParams.get('state'),code=req.nextUrl.searchParams.get('code');
  if(!saved?.state||!state||!sameState(saved.state,state)||!code||code.length>2000)return fail();
  try{const grant=await zohoExchange({region:c.region,clientId:c.id,clientSecret:c.secret,redirect:c.origin+'/api/business-solutions/zoho-books',code});const r=redirect(c.origin,'connected');r.cookies.set(stateCookie,'',{...opts,maxAge:0});r.cookies.set(accessCookie,sealSheetCookie({userId:bound,kind:'access',exp:grant.expiresAt,token:grant.token},c.key),{...opts,maxAge:Math.max(1,Math.floor((grant.expiresAt-Date.now())/1000))});return r;}catch{return fail();}
 }
 const ready=configured(c)&&req.nextUrl.origin===c.origin;return json({configured:ready,signedIn:Boolean(bound),connected:ready&&Boolean(bound&&openSheetCookie(req.cookies.get(accessCookie)?.value,c.key,bound,'access')),region:ready?c.region:null});
}
export async function POST(req:NextRequest){
 const c=config(),user=await getCurrentUser();if(!user?.id)return json({error:'Sign in first.'},401);
 if(req.headers.get('origin')!==c.origin||req.nextUrl.origin!==c.origin)return json({error:'Same-site request required.'},403);
 if(!c.region||!configured(c))return json({error:'Zoho Books connector setup is required.'},503);
 const bound='zoho:'+c.region+':'+user.id;
 try{const body=await req.text();if(body.length>1000)return json({error:'Invalid request.'},413);const input=JSON.parse(body) as {action?:string;org?:string;kind?:string};
  if(input.action==='connect'){const state=randomState(),r=json({url:zohoAuthorizeURL(c.region,c.id,c.origin+'/api/business-solutions/zoho-books',state)});r.cookies.set(stateCookie,sealSheetCookie({kind:'state',userId:bound,state,exp:Date.now()+120000},c.key),{...opts,maxAge:120});return r;}
  if(input.action==='disconnect'){const r=json({disconnected:true});r.cookies.set(accessCookie,'',{...opts,maxAge:0});r.cookies.set(stateCookie,'',{...opts,maxAge:0});return r;}
  const grant=openSheetCookie(req.cookies.get(accessCookie)?.value,c.key,bound,'access');if(!grant?.token)return json({error:'Connect Zoho Books first.'},401);
  if(input.action==='organizations')return json({organizations:await zohoOrganizations(c.region,grant.token)});
  if(input.action==='import'&&typeof input.org==='string'&&(input.kind==='receivable'||input.kind==='payable')){
    const data=await zohoOpenItems(c.region,grant.token,input.org,input.kind);return json({...data,name:'Zoho Books · '+input.kind+' · '+data.asOf});
  }
  return json({error:'Invalid Zoho request.'},400);
 }catch(e){return json({error:e instanceof InputError?e.message:'Zoho Books connector request failed.'},400);}
}
