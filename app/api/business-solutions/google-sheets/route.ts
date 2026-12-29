import {NextRequest,NextResponse} from 'next/server';
import {getCurrentUser} from '@/lib/auth-guards';
import {prisma} from '@/lib/prisma';
import {InputError} from '@/lib/business-intelligence';
import {authorizeSheetURL,exchangeSheetCode,fetchSheetRows,openSheetCookie,randomState,sameState,sealSheetCookie,sheetsPilotPolicy} from '@/lib/business-google-sheets';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'};
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
export const dynamic='force-dynamic';
export const runtime='nodejs';
const config=()=>({id:process.env.GOOGLE_SHEETS_CONNECTOR_CLIENT_ID??'',secret:process.env.GOOGLE_SHEETS_CONNECTOR_CLIENT_SECRET??'',key:process.env.BUSINESS_CONNECTOR_SECRET??'',origin:process.env.BUSINESS_CONNECTOR_ORIGIN??'https://kunwaranalytics.in'});
const isConfigured=(c:ReturnType<typeof config>)=>Boolean(c.id&&c.secret&&c.key.length>=32&&/^https:\/\/[^/]+$/.test(c.origin));
const pilotError='Google Sheets is currently available to invited, verified pilot accounts only. Export your worksheet as Excel or CSV for the same local analysis.';
async function pilot(user:Awaited<ReturnType<typeof getCurrentUser>>){
 const allowlist=process.env.GOOGLE_SHEETS_TEST_USERS;
 const publicApproved=process.env.GOOGLE_SHEETS_PUBLIC_APPROVED==='true';
 const check=sheetsPilotPolicy(allowlist,user?.email,undefined,publicApproved);
 if(!check.pilotOnly||!user?.id||!('listed' in check)||!check.listed)return check;
 try{const account=await prisma.user.findUnique({where:{id:user.id},select:{email:true,emailVerified:true}});return sheetsPilotPolicy(allowlist,user.email,account,publicApproved);}
 catch{return check;}
}
const stateCookie='__Host-kunwar-sheet-state',accessCookie='__Host-kunwar-sheet-access';
const opts={httpOnly:true,secure:true,sameSite:'lax' as const,path:'/'};
const workbench=(c:ReturnType<typeof config>,status:string)=>NextResponse.redirect(c.origin+'/business-solutions/data-workbench?googleSheets='+status,{headers});
export async function GET(req:NextRequest){
 const c=config(),user=await getCurrentUser(),callback=req.nextUrl.searchParams.has('code')||req.nextUrl.searchParams.has('error'),restriction=await pilot(user);
 if(callback){
  const fail=(status='failed')=>{const r=workbench(c,status);r.cookies.set(stateCookie,'',{...opts,maxAge:0});if(status==='pilot')r.cookies.set(accessCookie,'',{...opts,maxAge:0});return r;};
  if(!restriction.eligible)return fail('pilot');
  if(!user?.id||!isConfigured(c)||req.nextUrl.origin!==c.origin||req.nextUrl.searchParams.has('error'))return fail();
  const state=openSheetCookie(req.cookies.get(stateCookie)?.value,c.key,user.id,'state'),actual=req.nextUrl.searchParams.get('state'),code=req.nextUrl.searchParams.get('code');
  if(!state?.state||!state.verifier||!actual||!sameState(state.state,actual)||!code||code.length>2000)return fail();
  try{const token=await exchangeSheetCode({clientId:c.id,clientSecret:c.secret,redirect:c.origin+'/api/business-solutions/google-sheets',code,verifier:state.verifier});const r=workbench(c,'connected');r.cookies.set(stateCookie,'',{...opts,maxAge:0});r.cookies.set(accessCookie,sealSheetCookie({userId:user.id,exp:token.expiresAt,kind:'access',token:token.token},c.key),{...opts,maxAge:Math.max(1,Math.floor((token.expiresAt-Date.now())/1000))});return r;}catch{return fail();}
 }
 const configured=isConfigured(c)&&req.nextUrl.origin===c.origin;return json({configured,signedIn:Boolean(user?.id),pilotOnly:restriction.pilotOnly,eligible:restriction.eligible,connected:configured&&restriction.eligible&&Boolean(user?.id&&openSheetCookie(req.cookies.get(accessCookie)?.value,c.key,user.id,'access'))});
}
export async function POST(req:NextRequest){
 const c=config(),user=await getCurrentUser();if(!user?.id)return json({error:'Sign in first.'},401);if(req.headers.get('origin')!==req.nextUrl.origin||req.nextUrl.origin!==c.origin)return json({error:'Same-site request required.'},403);if(!isConfigured(c))return json({error:'Google Sheets connector has not been configured by the site administrator.'},503);
 try{
  const text=await req.text();if(text.length>1500)return json({error:'Invalid request.'},413);const input=JSON.parse(text) as {action?:string;sheet?:string;tab?:string};
  if(input.action!=='disconnect'&&!(await pilot(user)).eligible)return json({error:pilotError},403);
  if(input.action==='connect'){const state=randomState(),verifier=randomState(),exp=Date.now()+10*60000;const r=json({url:authorizeSheetURL(c.id,c.origin+'/api/business-solutions/google-sheets',state,verifier)});r.cookies.set(stateCookie,sealSheetCookie({userId:user.id,exp,kind:'state',state,verifier},c.key),{...opts,maxAge:600});return r;}
  if(input.action==='disconnect'){const r=json({disconnected:true});r.cookies.set(accessCookie,'',{...opts,maxAge:0});r.cookies.set(stateCookie,'',{...opts,maxAge:0});return r;}
  if(input.action==='import'&&typeof input.sheet==='string'&&typeof input.tab==='string'){
    const grant=openSheetCookie(req.cookies.get(accessCookie)?.value,c.key,user.id,'access');if(!grant?.token)return json({error:'Connect Google Sheets before importing.'},401);
    const csv=await fetchSheetRows(grant.token,input.sheet,input.tab);return json({csv,name:'Google Sheets · '+input.tab.trim().slice(0,80)});
  }
  return json({error:'Invalid connector request.'},400);
 }catch(e){return json({error:e instanceof InputError?e.message:'Google Sheets connector request failed.'},400);}
}
