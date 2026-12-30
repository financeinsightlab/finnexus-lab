// CI-only authenticated admin smoke, using a disposable PostgreSQL service.
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import bcryptjs from 'bcryptjs';
import {unzipSync} from 'fflate';

assert.equal(process.env.CI,'true','Admin fixture must run only in CI');
const fixtureDbPort=Number(process.env.KUNWAR_FIXTURE_DB_PORT||5433);
if(!Number.isInteger(fixtureDbPort)||fixtureDbPort<5433||fixtureDbPort>5499)throw Error('Invalid isolated fixture port');
const db = 'postgresql://kunwar_ci:fixture-only-password@127.0.0.1:'+fixtureDbPort+'/kunwar_admin_ci?sslmode=disable';
const base = 'http://127.0.0.1:3423';
const output = '.browser-audit';
await mkdir(output,{recursive:true});
const osEnv=Object.fromEntries(['SystemRoot','WINDIR','TEMP','TMP','USERPROFILE','APPDATA','LOCALAPPDATA','ComSpec','PATHEXT'].flatMap(k=>process.env[k]?[[k,process.env[k]]]:[]));
const env = {
  ...osEnv,
  PATH:process.env.PATH, HOME:process.env.HOME, NODE_ENV:'development', NEXT_TELEMETRY_DISABLED:'1',
  DATABASE_URL:db,DIRECT_URL:db,AUTH_URL:base,AUTH_TRUST_HOST:'true',
  AUTH_SECRET:randomBytes(32).toString('hex'), AI_ENCRYPTION_MASTER_KEY:randomBytes(32).toString('hex'), BUSINESS_DATASET_ENCRYPTION_KEY:randomBytes(32).toString('base64'),
  GOOGLE_CLIENT_ID:'ci-only-unused', GOOGLE_CLIENT_SECRET:'ci-only-unused', BUSINESS_REPORT_EMAIL_ENABLED:'true',
};
const root=process.env.AUDIT_PLAYWRIGHT_DIR;
const require=createRequire(root?join(root,'package.json'):import.meta.url);
const {chromium}=require('playwright');
// This command receives only the explicit loopback fixture URL, never inherited production env.
execFileSync(process.execPath,['node_modules/prisma/build/index.js','db','push','--skip-generate'],{env,stdio:'inherit',timeout:120000});
const pool=new pg.Pool({connectionString:db,max:2});
const prisma=new PrismaClient({adapter:new PrismaPg(pool)});
const fakePassword=randomBytes(18).toString('hex');
const hash=await bcryptjs.hash(fakePassword,10);
const adminEmail='admin-browser-fixture@example.invalid', memberEmail='member-browser-fixture@example.invalid';
const admin=await prisma.user.create({data:{email:adminEmail,name:'Fixture Admin',password:hash,role:'ADMIN',purchasedServices:[]}});
const member=await prisma.user.create({data:{email:memberEmail,name:'Fixture Member',password:hash,role:'MEMBER',purchasedServices:[]}});
const priorLogin=await prisma.loginEvent.create({data:{userId:member.id,provider:'credentials',createdAt:new Date(Date.now()-2*86400_000)}});
const draft=await prisma.post.create({data:{authorId:admin.id,title:'Existing synthetic CMS draft',slug:'ci-existing-synthetic-draft',content:'Synthetic draft must remain unchanged.',published:false}});
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','-H','127.0.0.1','-p','3423'],{env,stdio:['ignore','ignore','inherit']});
let browser;
const result={fixture:'isolated PostgreSQL and actual credentials sign-in',checks:[]};
try {
  let ready=false;
  for(let i=0;i<120;i++){try{const res=await fetch(base+'/auth/signin',{signal:AbortSignal.timeout(10000)});await res.body?.cancel();if(res.ok){ready=true;break}}catch{/* booting */}await wait(500);}
  assert.ok(ready,'Admin fixture app did not start');
  browser=await chromium.launch({headless:true,...(process.env.AUDIT_CHROME_EXECUTABLE?{executablePath:process.env.AUDIT_CHROME_EXECUTABLE}:{})});
  const context=await browser.newContext({viewport:{width:1280,height:510},colorScheme:'light',reducedMotion:'no-preference'});
  await context.route('**/*',r=>{const url=r.request().url();return url.startsWith(base+'/')||url.startsWith('data:')||url.startsWith('blob:')?r.continue():r.abort()});
  const page=await context.newPage();page.setDefaultTimeout(60000);page.setDefaultNavigationTimeout(120000);
  const anon=await context.request.get(base+'/api/admin/ai/credentials');
  assert.ok([401,403].includes(anon.status()),'Unauthenticated credentials access must fail');
  const anonActivity=await context.request.get(base+'/api/admin/login-activity');
  assert.ok([401,403].includes(anonActivity.status()),'Anonymous must not read sign-in history');
  const login=async(p,email)=>{
    // Exercise Auth.js's real credentials+CSRF endpoints with the disposable
    // password, sharing cookies with the browser. No synthetic JWT or auth bypass.
    await p.goto(base+'/auth/signin',{waitUntil:'domcontentloaded'});
    await p.locator('form input#email').waitFor({state:'visible'});
    // Leave the rendered sign-in page before exercising the API flow. Its
    // SessionProvider can start an anonymous /session request that rotates
    // the CSRF cookie between the fixture's CSRF GET and credentials POST.
    // The same browser context still shares the server-issued auth cookies.
    await p.goto('about:blank');
    const request=p.context().request;
    const csrf=await request.get(base+'/api/auth/csrf');
    assert.equal(csrf.status(),200,'Auth.js CSRF endpoint must respond');
    const {csrfToken}=await csrf.json();
    assert.ok(csrfToken,'CSRF token required');
    const csrfCookie=(await p.context().cookies(base)).find(c=>c.name.endsWith('authjs.csrf-token'));
    assert.ok(csrfCookie,'Auth.js must issue a CSRF cookie to the browser context');
    assert.equal(decodeURIComponent(csrfCookie.value).split('|')[0],csrfToken,'CSRF token and server-issued cookie must match');
    const res=await request.post(base+'/api/auth/callback/credentials',{
      form:{csrfToken,email,password:fakePassword,callbackUrl:base+'/dashboard'},
      headers:{'X-Auth-Return-Redirect':'1'},maxRedirects:0,
    });
    console.log('ADMIN_FIXTURE_STEP credentials response status='+res.status());
    const sessionResponse=await request.get(base+'/api/auth/session');
    const session=await sessionResponse.json();
    console.log('ADMIN_FIXTURE_STEP session status='+sessionResponse.status()+' authenticated='+Boolean(session?.user?.id)+' role='+String(session?.user?.role??'none'));
    assert.equal(sessionResponse.status(),200);
    assert.equal(session?.user?.email,email,'Real Auth.js credentials session must resolve fixture identity');
    assert.ok(session.user.id,'Session must have a persisted user ID');
  };
  await login(page,adminEmail); console.log('ADMIN_FIXTURE_STEP signed-in synthetic admin');
  assert.equal(await prisma.loginEvent.count({where:{userId:admin.id,provider:'credentials'}}),1,'A real credentials login must record exactly one event');
  assert.equal(await prisma.session.count(),0,'Fixture JWT sign-in must not need persisted sessions');
  const initialActivity=await context.request.get(base+'/api/admin/login-activity');
  assert.equal(initialActivity.status(),200);
  const initialActivityData=await initialActivity.json();
  assert.equal(initialActivityData.activeUsers,1,'Recent activity is based on fresh authenticated events, not old logins or JWT session rows');
  assert.equal(initialActivityData.totalLogins,2,'Earlier login event is preserved and actual sign-in adds one');
  assert.ok(initialActivityData.recent.some(event=>event.email===adminEmail),'Admin sign-in event is returned');
  assert.ok(initialActivity.headers()['cache-control'].includes('no-store'),'Private activity must not be cached');
  assert.ok(initialActivityData.recent.every(event=>!('userAgent' in event)&&!('ipAddress' in event)&&!('userId' in event)),'Sign-in feed must not disclose private tracking fields');
  result.checks.push('Real login event, 15-minute distinct active count without session rows and no-store admin feed');
  await page.goto(base+'/admin',{waitUntil:'domcontentloaded'});
  const desktopNav=page.locator('nav[aria-label="Admin sections"]:visible').first();
  await desktopNav.waitFor({state:'visible'});
  const navInfo=await desktopNav.evaluate(e=>({height:e.clientHeight,content:e.scrollHeight,overflow:getComputedStyle(e).overflowY,marker:e.hasAttribute('data-lenis-prevent')}));
  assert.ok(navInfo.marker&&navInfo.overflow==='auto'&&navInfo.content>navInfo.height,'Desktop admin menu must be independently scrollable');
  const box=await desktopNav.boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.wheel(0,600);
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('nav[aria-label="Admin sections"]')).some(e=>e.getBoundingClientRect().width>0&&e.scrollTop>0));
  const down=await desktopNav.evaluate(e=>e.scrollTop);
  await page.mouse.wheel(0,-600);
  await page.waitForFunction(previous=>Array.from(document.querySelectorAll('nav[aria-label="Admin sections"]')).some(e=>e.getBoundingClientRect().width>0&&e.scrollTop<previous),down);
  result.checks.push('Authenticated desktop navigation scrolls both directions'); console.log('ADMIN_FIXTURE_STEP desktop nav scroll passed');
  // Test the actual theme toggle rather than spoofing the DOM.
  const dark=page.getByRole('button',{name:'Switch to dark mode'});
  if(await dark.count()){await dark.click();await page.waitForFunction(()=>document.documentElement.classList.contains('dark'));}
  await page.screenshot({path:join(output,'admin-dashboard-dark.png'),animations:'disabled'});
  await page.setViewportSize({width:390,height:540});
  await page.getByRole('button',{name:'Open sidebar'}).click();
  const mobileNav=page.locator('#admin-mobile-sidebar nav[aria-label="Admin sections"]');
  await mobileNav.waitFor({state:'visible'});
  const mobileInfo=await mobileNav.evaluate(e=>({height:e.clientHeight,content:e.scrollHeight,marker:e.hasAttribute('data-lenis-prevent')}));
  assert.ok(mobileInfo.marker&&mobileInfo.content>mobileInfo.height,'Mobile admin navigation must fit a short viewport');
  // Wait for the drawer's opening animation AND pointer hit target; merely
  // visible bounding boxes may still be moving in from offscreen.
  await page.waitForFunction(()=>{
    const nav=document.querySelector('#admin-mobile-sidebar nav[aria-label="Admin sections"]');
    if(!nav)return false;
    const b=nav.getBoundingClientRect();
    const target=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
    return b.x>=0&&b.width>0&&b.height>0&&target&&nav.contains(target);
  });
  await wait(350);
  const mobileBox=await mobileNav.boundingBox();
  await page.mouse.move(mobileBox.x+mobileBox.width/2,mobileBox.y+mobileBox.height/2); await page.mouse.wheel(0,500);
  await page.waitForFunction(()=>document.querySelector('#admin-mobile-sidebar nav[aria-label="Admin sections"]')?.scrollTop>0);
  const mobileDown=await mobileNav.evaluate(e=>e.scrollTop);
  await page.mouse.wheel(0,-700);
  await page.waitForFunction(previous=>document.querySelector('#admin-mobile-sidebar nav[aria-label="Admin sections"]')?.scrollTop<previous,mobileDown);
  await wait(300);
  const touch=await context.newCDPSession(page);
  await touch.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  const mx=Math.round(mobileBox.x+mobileBox.width/2),my=Math.round(mobileBox.y+mobileBox.height/2);
  const swipe=async(direction)=>{
    const distance=Math.min(Math.floor(mobileBox.height*.35),100);
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:mx,y:my+direction*distance}]});
    for(let i=1;i<=8;i++){
      await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:Math.round(my+direction*distance-2*direction*distance*i/8)}]});
      await wait(40);
    }
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await wait(400);
  };
  const top=await mobileNav.evaluate(e=>e.scrollTop);
  await swipe(1);
  const touchDown=await mobileNav.evaluate(e=>e.scrollTop);
  assert.ok(touchDown>top,'Admin mobile touch must scroll down');
  await swipe(-1);
  assert.ok(await mobileNav.evaluate(e=>e.scrollTop)<touchDown,'Admin mobile touch must scroll up');
  await touch.send('Emulation.setTouchEmulationEnabled',{enabled:false});await touch.detach();
  result.checks.push('Authenticated mobile menu scrolls with wheel and touch in both directions'); console.log('ADMIN_FIXTURE_STEP mobile nav scroll passed');
  await page.screenshot({path:join(output,'admin-mobile-sidebar-dark.png'),animations:'disabled'});
  await page.locator('#admin-mobile-sidebar').getByRole('button',{name:'Close admin navigation'}).click();
  await page.waitForFunction(()=>!document.body.hasAttribute('data-scroll-locked'));
  // Existing CMS panel: read-only UI navigation on the synthetic account;
  // no draft save or publish occurs.
  await page.setViewportSize({width:1280,height:510});
  await page.goto(base+'/admin/cms/new',{waitUntil:'domcontentloaded'});
  // Tiptap uses immediatelyRender:false; its real editable element proves the CMS client has hydrated.
  await page.locator('.tiptap.ProseMirror[contenteditable="true"]').waitFor({state:'visible'});
  await page.getByRole('button',{name:'Open content settings'}).click();
  await page.locator('button[aria-controls="cms-settings-panel"][aria-expanded="true"]').waitFor({state:'visible'});
  const settings=page.locator('#cms-settings-panel');
  await settings.waitFor({state:'visible'});
  await page.waitForFunction(()=>{const e=document.querySelector('#cms-settings-panel');if(!e)return false;const b=e.getBoundingClientRect();return e.scrollHeight>e.clientHeight&&e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));});
  const settingsBox=await settings.boundingBox();
  await page.mouse.move(settingsBox.x+settingsBox.width/2,settingsBox.y+settingsBox.height/2);
  await page.mouse.wheel(0,450);
  await page.waitForFunction(()=>document.querySelector('#cms-settings-panel')?.scrollTop>0);
  const settingsDown=await settings.evaluate(e=>e.scrollTop);
  await page.mouse.wheel(0,-500);
  await page.waitForFunction(previous=>document.querySelector('#cms-settings-panel')?.scrollTop<previous,settingsDown);
  result.checks.push('CMS content settings panel scrolls both directions without saving');
  console.log('ADMIN_FIXTURE_STEP CMS settings scroll passed');
  await page.setViewportSize({width:1280,height:760});
  // Verify admin UI controls and storage without a network provider call.
  await page.goto(base+'/admin/ai',{waitUntil:'domcontentloaded'});
  await page.locator('[data-ai-control-ready="true"]').waitFor({state:'visible'});
  await page.getByRole('heading',{name:/AI Control Center/}).waitFor({state:'visible'});
  await page.getByRole('button',{name:'Providers & Multi-Credentials'}).click();
  const key='fixture-not-a-real-provider-key-'+randomBytes(10).toString('hex');
  const added=await context.request.post(base+'/api/admin/ai/credentials',{headers:{origin:base},data:{providerId:'openai',label:'Synthetic browser key',apiKey:key}});
  assert.equal(added.status(),200,'Synthetic credential should save');
  const addedJson=await added.json();
  assert.ok(addedJson.success&&!JSON.stringify(addedJson).includes(key),'Credential response must be masked');
  const stored=await prisma.aIProviderCredential.findUnique({where:{id:addedJson.credential.id}});
  assert.ok(stored&&!stored.enabled&&stored.status==='DISABLED'&&stored.encryptedSecret!==key&&stored.nonce&&stored.authTag,'Key encrypted and inactive until tested');
  const listed=await context.request.get(base+'/api/admin/ai/credentials');
  const listedJson=await listed.json();
  assert.equal(listed.status(),200);
  assert.ok(listedJson.credentials.some(c=>c.id===stored.id)&&!JSON.stringify(listedJson).includes(key)&&!Object.hasOwn(listedJson.credentials[0],'encryptedSecret'),'Admin list must omit secret data');
  result.checks.push('Synthetic provider credential encrypted, masked and disabled'); console.log('ADMIN_FIXTURE_STEP credential masked and disabled');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-ai-control-ready="true"]').waitFor({state:'visible'});
  await page.getByRole('button',{name:'Providers & Multi-Credentials'}).click();
  await page.getByText('Synthetic browser key',{exact:true}).waitFor({state:'visible'});
  await page.screenshot({path:join(output,'admin-ai-credentials-dark.png'),animations:'disabled'});
  // Seven independent inactive fixture credentials and ten supported provider adapters.
  const aiOrigin={Origin:base};
  for(const providerId of ['gemini','groq','mistral','cerebras','together','fireworks']){
    const fixtureKey='fixture-only-'+providerId+'-'+randomBytes(10).toString('hex');
    const added=await context.request.post(base+'/api/admin/ai/credentials',{headers:{origin:base},data:{providerId,label:'Fixture '+providerId,apiKey:fixtureKey}});
    assert.equal(added.status(),200);
    const data=await added.json();assert.ok(!JSON.stringify(data).includes(fixtureKey));
    const saved=await prisma.aIProviderCredential.findUnique({where:{id:data.credential.id}});
    assert.ok(saved&&!saved.enabled&&saved.status==='DISABLED'&&saved.encryptedSecret!==fixtureKey);
  }
  assert.equal(await prisma.aIProviderCredential.count(),7);
  const aiRoutes=base+'/api/admin/ai/routes';
  const initialRoutes=await context.request.get(aiRoutes);assert.equal(initialRoutes.status(),200);
  const askRoute=(await initialRoutes.json()).routes.find(r=>r.taskKey==='ask-kunwar');assert.ok(askRoute);
  const approvedPool=[{provider:'gemini',model:'gemini-flash-latest',requestsPerMinute:2,requestsPerDay:20},{provider:'groq',model:'openai/gpt-oss-20b',requestsPerMinute:2,requestsPerDay:20},{provider:'mistral',model:'mistral-small-latest',requestsPerMinute:2,requestsPerDay:20},{provider:'cerebras',model:'gpt-oss-120b',requestsPerMinute:2,requestsPerDay:20},{provider:'openai',model:'gpt-5-mini',requestsPerMinute:2,requestsPerDay:20},{provider:'together',model:'MiniMaxAI/MiniMax-M3.1-Flash',requestsPerMinute:2,requestsPerDay:20},{provider:'fireworks',model:'accounts/fireworks/models/glm-5p3-flash',requestsPerMinute:2,requestsPerDay:20}];
  // All keys are disabled fixture keys. No actual provider requests are sent.
  assert.equal((await context.request.post(aiRoutes,{headers:aiOrigin,data:{...askRoute,providerPool:[approvedPool[0],approvedPool[0]]}})).status(),400,'Duplicate provider denied');
  const poolSave=await context.request.post(aiRoutes,{headers:aiOrigin,data:{...askRoute,providerPool:approvedPool}});
  assert.equal(poolSave.status(),200);
  const poolRead=(await (await context.request.get(aiRoutes)).json()).routes.find(r=>r.taskKey==='ask-kunwar');
  assert.deepEqual(poolRead.providerPool,approvedPool,'Seven approved model/cap settings persist');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-ai-control-ready="true"]').waitFor({state:'visible'});
  await page.getByRole('button',{name:'Task Routing Engine'}).click();
  const askPool=page.getByRole('group',{name:'Balanced provider pool (optional)'}).first();
  await askPool.getByRole('checkbox',{name:'Google Gemini',exact:true}).waitFor();
  assert.equal(await askPool.locator('input[type="checkbox"]:checked').count(),7,'Seven selected providers visible in real Admin Panel');
  assert.equal(await askPool.locator('input[type="checkbox"]').count(),10,'Ten reviewed provider adapters displayed');
  await askPool.getByRole('checkbox',{name:'Together AI (billing may apply)',exact:true}).waitFor();await askPool.getByRole('checkbox',{name:'Fireworks AI (billing may apply)',exact:true}).waitFor();
  assert.equal(await prisma.aIProviderCredential.count({where:{enabled:true}}),0,'Saving a pool never activates untested credentials');
  // Foreign origins must not create/delete/test/activate a credential; no provider call or deletion.
  const foreign={Origin:'https://foreign.invalid'};
  assert.equal((await context.request.post(base+'/api/admin/ai/credentials',{headers:foreign,data:{providerId:'gemini',label:'Denied fixture',apiKey:'dummy-fake-key'}})).status(),403);
  assert.equal((await context.request.delete(base+'/api/admin/ai/credentials?id='+stored.id,{headers:foreign})).status(),403);
  assert.equal((await context.request.post(base+'/api/admin/ai/credentials/'+stored.id+'/test',{headers:foreign,data:{model:'gpt-5-mini'}})).status(),403);
  assert.equal((await context.request.post(base+'/api/admin/ai/credentials/'+stored.id+'/toggle',{headers:foreign,data:{enabled:true}})).status(),403);
  assert.equal((await context.request.post(base+'/api/admin/ai/credentials/'+stored.id+'/toggle',{headers:aiOrigin,data:{enabled:true}})).status(),400,'Untested credential cannot activate');
  assert.equal((await context.request.post(base+'/api/admin/ai/credentials',{headers:aiOrigin,data:{apiKey:'x'.repeat(20000)}})).status(),413);
  assert.equal(await prisma.aIProviderCredential.count(),7,'Denied operations preserve all stored synthetic keys');
  console.log('AI_CREDENTIAL_MUTATION_BOUNDARY_FIXTURE_OK');
  const switchURL=base+'/api/admin/ai/kill-switch';
  assert.equal((await context.request.post(switchURL,{headers:{Origin:'https://foreign.invalid'},data:{active:true}})).status(),403);
  assert.equal((await context.request.post(switchURL,{headers:aiOrigin,data:{active:'yes'}})).status(),400);
  const on=await context.request.post(switchURL,{headers:aiOrigin,data:{active:true}});assert.equal(on.status(),200);assert.equal((await on.json()).killSwitchActive,true);
  assert.equal((await prisma.aIControlState.findUnique({where:{id:'global'}}))?.disabled,true,'Shared database switch persists independently of runtime');
  assert.equal((await (await context.request.get(switchURL)).json()).active,true);
  const off=await context.request.post(switchURL,{headers:aiOrigin,data:{active:false}});assert.equal(off.status(),200);assert.equal((await off.json()).killSwitchActive,false);
  assert.equal((await prisma.aIControlState.findUnique({where:{id:'global'}}))?.disabled,false);
  result.checks.push('Seven masked inactive fixture credentials, ten provider options, persisted pool, credential mutation origin/body guards and shared kill switch; no paid or external provider calls');console.log('AI_ADMIN_POOL_FIXTURE_OK');

  // Two inactive fixture campaigns prove additive save and targeting retrieval.
  for(const [title,route] of [['Fixture existing promotion','/tools'],['Fixture business promotion','/business-solutions/dashboard']]){
    const res=await context.request.post(base+'/api/admin/content/promotions',{data:{brandName:'CI fixture only',title,shortDescription:'Synthetic inactive test campaign, never published.',ctaText:'Example',destinationUrl:'https://example.invalid/',category:'Test',active:false,targets:[{mode:'INCLUDE',targetType:'PATH',targetValue:route,includeDescendants:false}],placements:[{slot:'CONTENT_TOP',weight:1},{slot:'CONTENT_BOTTOM',weight:2}]}});
    assert.equal(res.status(),201,'Fixture promotion must save');
  }
  const list=await context.request.get(base+'/api/admin/content/promotions');assert.equal(list.status(),200);
  const campaigns=(await list.json()).promotions;
  assert.ok(campaigns.some(p=>p.title==='Fixture existing promotion')&&campaigns.some(p=>p.title==='Fixture business promotion'),'Adding a new campaign must keep the first campaign');
  const business=campaigns.find(p=>p.title==='Fixture business promotion');
  assert.ok(business.effectiveTargets.some(t=>t.targetValue==='/business-solutions/dashboard')&&business.effectivePlacements.some(p=>p.slot==='CONTENT_BOTTOM'),'Business targeting and placement must round-trip');
  result.checks.push('Both inactive campaigns retained; route and placement round-trip'); console.log('ADMIN_FIXTURE_STEP additive promotion round-trip passed');
  await page.goto(base+'/admin/product-content',{waitUntil:'domcontentloaded'});
  await page.getByRole('tab',{name:/Promotions/}).click();
  await page.getByText('Affiliate and sponsored partner promotions',{exact:true}).waitFor({state:'visible'});
  await page.screenshot({path:join(output,'admin-promotion-controls-dark.png'),animations:'disabled'});
  const saved=await prisma.post.findUnique({where:{id:draft.id}});
  assert.equal(saved?.content,draft.content);assert.equal(saved?.published,false);
  assert.ok(await prisma.user.findUnique({where:{id:member.id}}),'Existing member fixture must survive');
  result.checks.push('Original CMS and member fixture records unchanged');
  // Independent member browser first records an anonymous view, then signs
  // in on the same browser and path. Preserve both records and attribution.
  // Independent ordinary member session cannot enter admin or access credential data.
  const memberContext=await browser.newContext();memberContext.setDefaultTimeout(60000);memberContext.setDefaultNavigationTimeout(120000);
  await memberContext.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  const memberPage=await memberContext.newPage();
  const fixtureSession='fixture-browser-id-'+randomBytes(8).toString('hex');
  const track=(ctx)=>ctx.request.post(base+'/api/analytics/track',{data:{sessionId:fixtureSession,path:'/fixture-page',durationMs:1000}});
  const anonTrack=await track(memberContext);assert.equal(anonTrack.status(),200);
  assert.equal(await prisma.pageView.count({where:{sessionId:fixtureSession,userId:null}}),1,'Anonymous page history recorded');
  await login(memberPage,memberEmail);
  assert.equal(await prisma.loginEvent.count({where:{userId:member.id}}),2,'Returning member creates a new event and preserves old history');
  await track(memberContext);await track(memberContext);
  assert.equal(await prisma.pageView.count({where:{sessionId:fixtureSession,userId:null}}),1,'Anonymous page history is retained');
  assert.equal(await prisma.pageView.count({where:{sessionId:fixtureSession,userId:member.id}}),1,'Authenticated tracking records separate identity-specific history and updates it only');
  const memberApi=await memberContext.request.get(base+'/api/admin/login-activity');
  assert.ok([401,403].includes(memberApi.status()),'Member may not read admin login activity');
  const refreshed=await context.request.get(base+'/api/admin/login-activity');
  assert.equal(refreshed.status(),200);
  const activity=await refreshed.json();
  assert.equal(activity.activeUsers,2,'Second member and repeated member views must count as one identity');
  assert.equal(activity.totalLogins,3,'Admin login and returning member sign-ins visible');
  assert.ok(activity.recent.some(event=>event.email===memberEmail),'Member sign-in visible with actual identity');
  assert.ok(await prisma.loginEvent.findUnique({where:{id:priorLogin.id}}),'Previous login event survives');
  await page.goto(base+'/admin',{waitUntil:'domcontentloaded'});
  const signIns=page.getByRole('region',{name:'Recent sign-ins'});
  await signIns.getByText(memberEmail,{exact:true}).first().waitFor({state:'visible'});
  await signIns.getByRole('button',{name:'Refresh sign-ins'}).click();
  await signIns.getByText(memberEmail,{exact:true}).first().waitFor({state:'visible'});
  await page.goto(base+'/admin/users',{waitUntil:'domcontentloaded'});
  const memberRow=page.getByRole('row').filter({hasText:memberEmail});
  await memberRow.getByText(/Last sign-in/).waitFor({state:'visible'});
  await memberRow.getByText('RECENT ACTIVITY',{exact:true}).waitFor({state:'visible'});
  // The directory must not serialize even password hashes into the client.
  assert.ok(!(await page.content()).includes(hash),'User list response must not include password hash');
  await page.goto(base+'/admin/analytics',{waitUntil:'domcontentloaded'});
  await page.getByRole('region',{name:'Recent sign-ins'}).getByText(memberEmail,{exact:true}).first().waitFor({state:'visible'});
  result.checks.push('Returning member visible in overview, directory and analytics; old/anonymous history preserved; restricted API; no credential serialization');
  console.log('ADMIN_FIXTURE_STEP sign-in visibility and attribution verified');
  // Synthetic manual checkout: no transfer, UPI app, real payment or activation.
  const checkoutEndpoint=base+'/api/payments/manual-upi/submissions',fixtureReference='FIXTURE-NO-TRANSFER-'+randomBytes(6).toString('hex').toUpperCase();
  const crossOrigin=await memberContext.request.post(checkoutEndpoint,{headers:{Origin:'https://example.invalid','Sec-Fetch-Site':'cross-site'},data:{plan:'PRO',transactionReference:fixtureReference}});assert.equal(crossOrigin.status(),403);
  assert.equal(await prisma.paymentSubmission.count({where:{userId:member.id}}),0,'Cross-origin attempt must create nothing');
  await memberPage.goto(base+'/checkout/pro',{waitUntil:'domcontentloaded',timeout:120000});
  await memberPage.locator('[data-checkout-ready="true"]').waitFor();
  await memberPage.getByLabel('UPI transaction reference',{exact:true}).fill(fixtureReference);
  await memberPage.getByRole('button',{name:'Submit payment reference'}).click();
  await memberPage.getByText('Reference submitted. Premium access remains inactive until an administrator approves it.',{exact:true}).waitFor();
  const pendingPayment=await prisma.paymentSubmission.findUnique({where:{transactionReference:fixtureReference}});
  assert.ok(pendingPayment);assert.equal(pendingPayment.status,'PENDING');assert.equal(pendingPayment.amountMinor,99900);assert.equal(pendingPayment.userId,member.id);
  const memberPlanAfter=await prisma.user.findUnique({where:{id:member.id},select:{subscriptionPlan:true,subscriptionStatus:true}});
  assert.notEqual(memberPlanAfter?.subscriptionPlan,'PRO','Pending self-reported reference must not activate Pro');
  const ownPayment=await memberContext.request.get(checkoutEndpoint);assert.equal(ownPayment.status(),200);assert.match(ownPayment.headers()['cache-control'],/no-store/);assert.equal((await ownPayment.json()).payments[0].transactionReference,fixtureReference);
  const otherPayment=await context.request.get(checkoutEndpoint);assert.equal(otherPayment.status(),200);assert.ok(!(await otherPayment.json()).payments.some(x=>x.transactionReference===fixtureReference),'Other account cannot read private reference from personal endpoint');
  const duplicate=await memberContext.request.post(checkoutEndpoint,{headers:{Origin:base,'Sec-Fetch-Site':'same-origin'},data:{plan:'PRO',transactionReference:fixtureReference}});assert.equal(duplicate.status(),409);assert.equal(await prisma.paymentSubmission.count({where:{userId:member.id}}),1);
  await page.goto(base+'/admin/payments',{waitUntil:'domcontentloaded'});await page.getByText(fixtureReference,{exact:true}).waitFor();assert.equal(await prisma.paymentAuditEvent.count({where:{paymentId:pendingPayment.id,action:'SUBMITTED'}}),1);
  const paymentCard=page.getByRole('article').filter({hasText:fixtureReference});await paymentCard.getByRole('textbox').fill('Synthetic fixture: no transfer occurred');await paymentCard.getByRole('button',{name:'Reject',exact:true}).click();await page.getByText('Payment rejected; no premium access was granted.',{exact:true}).waitFor();assert.equal((await prisma.paymentSubmission.findUnique({where:{id:pendingPayment.id}})).status,'REJECTED');assert.equal(await prisma.paymentAuditEvent.count({where:{paymentId:pendingPayment.id}}),2);assert.notEqual((await prisma.user.findUnique({where:{id:member.id},select:{subscriptionPlan:true}})).subscriptionPlan,'PRO');
  console.log('MANUAL_CHECKOUT_LOCAL_FIXTURE_OK cross-origin denied, actual synthetic pending reference UI, price fixed, private history, duplicate denied, no premium activation or payment');
  result.checks.push('Synthetic manual checkout cross-origin deny, pending-only reference, private history, duplicate protection and admin visibility; no transfer');

  // Preserve owner context for the separate tenant tests.
  await memberPage.goto(base+'/admin',{waitUntil:'domcontentloaded'});
  assert.ok(!new URL(memberPage.url()).pathname.startsWith('/admin'),'Member must not enter admin');
  const forbidden=await memberContext.request.get(base+'/api/admin/ai/credentials');
  assert.ok([401,403].includes(forbidden.status()),'Member credentials API must deny');
  result.checks.push('Ordinary member cannot enter admin or read AI credentials');
  // Real tenant-bound report history, using only disposable fixture records.
  const originHeaders={Origin:base};
  const createWorkspace=await context.request.post(base+'/api/business-solutions/workspaces',{headers:originHeaders,data:{name:'Synthetic report organization'}});
  assert.equal(createWorkspace.status(),201,'Authenticated owner can create a private workspace.');
  const org=(await createWorkspace.json()).workspace;
  assert.ok(org.id);
  await prisma.membership.create({data:{userId:member.id,orgId:org.id,role:'MEMBER'}});
  const reportSummary={label:'Synthetic report',periodStart:'2026-12-01',snapshotDate:'2026-12-29',reports:[{id:'cash',title:'Cash',metrics:[['Revenue','₹1,000']]}]};
  const save=await context.request.post(base+'/api/business-solutions/report-history',{headers:originHeaders,data:{...reportSummary,orgId:org.id}});
  assert.equal(save.status(),201,'Authorized workspace owner saves aggregate report.');
  const invalid=await context.request.post(base+'/api/business-solutions/report-history',{headers:originHeaders,data:{...reportSummary,reports:[{...reportSummary.reports[0],rows:[['raw record']]}]}});
  assert.equal(invalid.status(),400,'Raw row payload must be rejected.');
  const personal=await context.request.post(base+'/api/business-solutions/report-history',{headers:originHeaders,data:{...reportSummary,label:'Private owner summary'}});
  assert.equal(personal.status(),201);
  const teamSummary=(await save.json()).snapshot.id,personalSummary=(await personal.json()).snapshot.id;
  const note=await memberContext.request.post(base+'/api/business-solutions/report-notes',{headers:originHeaders,data:{snapshotId:teamSummary,kind:'ACTION',body:'Fixture review action'}});
  assert.equal(note.status(),201,'Authorized member contributes note without modifying report');
  const teamNotes=await context.request.get(base+'/api/business-solutions/report-notes?snapshot='+teamSummary);assert.equal(teamNotes.status(),200);assert.equal((await teamNotes.json()).notes[0].body,'Fixture review action');
  const deniedNote=await memberContext.request.get(base+'/api/business-solutions/report-notes?snapshot='+personalSummary);assert.equal(deniedNote.status(),404,'No access to personal report notes');
  const deniedWrite=await memberContext.request.post(base+'/api/business-solutions/report-notes',{headers:originHeaders,data:{snapshotId:personalSummary,kind:'COMMENT',body:'Unauthorized'}});assert.equal(deniedWrite.status(),404);
  result.checks.push('Shared review notes preserve report and personal tenant boundaries');
  const approvalAPI=base+'/api/business-solutions/report-approval';
  const personalApproval=await context.request.get(approvalAPI+'?snapshot='+personalSummary);assert.equal(personalApproval.status(),404,'Personal reports have no company approval workflow.');
  const invalidRevision=await memberContext.request.post(approvalAPI,{headers:originHeaders,data:{snapshotId:teamSummary,expectedRevision:10,action:'submit'}});assert.equal(invalidRevision.status(),409);
  async function openApproval(view){await view.goto(base+'/business-solutions/data-workbench',{waitUntil:'domcontentloaded',timeout:120000});await view.locator('[data-workbench-ready="true"]').waitFor();await view.getByRole('button',{name:'Open report history',exact:true}).click();const workspace= view.getByRole('combobox',{name:'Workspace',exact:true});await workspace.selectOption(org.id);const panel=view.getByRole('region',{name:'Company report approval workflow'});await panel.getByLabel('Company report for approval').selectOption(teamSummary);return panel;}
  const memberApproval=await openApproval(memberPage);await memberApproval.getByRole('button',{name:'Submit for review'}).click();await memberApproval.getByText('Current review: Submitted for review',{exact:true}).waitFor();
  const deniedApproval=await memberContext.request.post(approvalAPI,{headers:originHeaders,data:{snapshotId:teamSummary,expectedRevision:1,action:'approve'}});assert.equal(deniedApproval.status(),403,'Member cannot approve own or any report.');
  const ownerApproval=await openApproval(page);await ownerApproval.getByLabel('Review reason or note (required for changes)').fill('Fixture source period review');await ownerApproval.getByRole('button',{name:'Request changes'}).click();await ownerApproval.getByText('Current review: Changes requested',{exact:true}).waitFor();
  await memberApproval.getByRole('button',{name:'Refresh review status'}).click();await memberApproval.getByRole('button',{name:'Submit for review'}).click();await memberApproval.getByText('Current review: Submitted for review',{exact:true}).waitFor();
  await ownerApproval.getByRole('button',{name:'Refresh review status'}).click();await ownerApproval.getByRole('button',{name:'Approve company report'}).click();await ownerApproval.getByText('Current review: Approved',{exact:true}).waitFor();
  const reviewState=await prisma.businessReportReview.findUnique({where:{snapshotId:teamSummary}});assert.equal(reviewState.status,'APPROVED');assert.equal(reviewState.revision,4);assert.equal(await prisma.businessReportReviewEvent.count({where:{snapshotId:teamSummary}}),4);
  const currentSnapshot=await prisma.businessReportSnapshot.findUnique({where:{id:teamSummary}});assert.deepEqual(currentSnapshot.reports,reportSummary.reports);
  result.checks.push('Company report member submission, separate owner change request and approval, stale action rejected, private audit history and source summary unchanged');console.log('COMPANY_REPORT_APPROVAL_FIXTURE_OK');
  const scoped=await memberContext.request.get(base+'/api/business-solutions/report-history?org='+org.id);
  assert.equal(scoped.status(),200);
  assert.equal((await scoped.json()).snapshots.length,1,'Workspace member sees organization aggregate only.');
  const memberWrite=await memberContext.request.post(base+'/api/business-solutions/report-history',{headers:originHeaders,data:{...reportSummary,orgId:org.id}});
  assert.equal(memberWrite.status(),403,'Read-only member cannot write reports.');
  const memberPersonal=await memberContext.request.get(base+'/api/business-solutions/report-history');
  assert.equal((await memberPersonal.json()).snapshots.length,0,'Other user personal history is not exposed.');
  const memberOrg=await memberContext.request.post(base+'/api/business-solutions/workspaces',{headers:originHeaders,data:{name:'Synthetic second tenant'}});
  assert.equal(memberOrg.status(),201);
  const memberOrgId=(await memberOrg.json()).workspace.id;
  const forbiddenTenant=await context.request.get(base+'/api/business-solutions/report-history?org='+memberOrgId);
  assert.equal(forbiddenTenant.status(),403,'Platform administrator does not bypass tenant boundary.');
  // Personal dashboard layout permissions and optimistic revision protection.
  const layoutAPI=base+'/api/business-solutions/dashboard-layout';
  const layoutPayload={orgId:org.id,pins:[{reportId:'orders',metric:'Net sales'}],expectedRevision:null};
  const ownerLayout=await context.request.post(layoutAPI,{headers:originHeaders,data:layoutPayload});assert.equal(ownerLayout.status(),200);
  const ownerSaved=(await ownerLayout.json()).layout;assert.equal(ownerSaved.revision,1);assert.deepEqual(ownerSaved.pins,layoutPayload.pins);
  assert.equal((await context.request.post(layoutAPI,{headers:originHeaders,data:layoutPayload})).status(),409,'Blind overwrite fails');
  assert.equal((await context.request.post(layoutAPI,{headers:originHeaders,data:{...layoutPayload,expectedRevision:1,pins:[{...layoutPayload.pins[0],value:'fixture private financial amount'}]}})).status(),400,'Values are not accepted');
  assert.equal((await context.request.post(layoutAPI,{headers:{Origin:'https://foreign.invalid'},data:layoutPayload})).status(),403,'Cross-site save rejected');
  assert.equal((await context.request.get(layoutAPI+'?org='+memberOrgId)).status(),403,'Platform admin cannot read another tenant layout');
  const memberLayout=await memberContext.request.get(layoutAPI+'?org='+org.id);assert.equal(memberLayout.status(),200);assert.equal((await memberLayout.json()).layout,null,'Co-member cannot see owner preference');
  const memberSaved=await memberContext.request.post(layoutAPI,{headers:originHeaders,data:{...layoutPayload,pins:[{reportId:'orders',metric:'Contribution'}]}});assert.equal(memberSaved.status(),200,'Member may save own personal layout');
  const ownerAgain=await context.request.get(layoutAPI+'?org='+org.id);assert.equal(ownerAgain.status(),200);assert.deepEqual((await ownerAgain.json()).layout.pins,layoutPayload.pins);
  assert.ok(ownerAgain.headers()['cache-control'].includes('no-store'));
  console.log('PRIVATE_DASHBOARD_LAYOUT_FIXTURE_OK owner/member isolation, revision, no financial values');
  // One-time verified-account team invitation. No external email or real invite.
  const inviteEmail='verified-invitee-fixture@example.invalid';
  const invitee=await prisma.user.create({data:{email:inviteEmail,name:'Fixture invitee',password:hash,role:'MEMBER',emailVerified:new Date(),purchasedServices:[]}});
  const made=await context.request.post(base+'/api/business-solutions/workspace-invitations',{headers:originHeaders,data:{action:'create',orgId:org.id,email:inviteEmail}});
  assert.equal(made.status(),201,'Owner creates recipient-bound invitation');
  const token=(await made.json()).token;assert.match(token,/^[a-f0-9]{64}$/);
  const badRedeem=await memberContext.request.post(base+'/api/business-solutions/workspace-invitations',{headers:originHeaders,data:{action:'redeem',token}});
  assert.equal(badRedeem.status(),403,'Wrong or unverified identity cannot redeem invite');
  const inviteeContext=await browser.newContext();
  await inviteeContext.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  const inviteePage=await inviteeContext.newPage();await login(inviteePage,inviteEmail);
  const redeemed=await inviteeContext.request.post(base+'/api/business-solutions/workspace-invitations',{headers:originHeaders,data:{action:'redeem',token}});
  assert.equal(redeemed.status(),200,'Verified intended email may redeem link');
  assert.equal((await prisma.membership.findUnique({where:{userId_orgId:{userId:invitee.id,orgId:org.id}}}))?.role,'MEMBER');
  const reused=await inviteeContext.request.post(base+'/api/business-solutions/workspace-invitations',{headers:originHeaders,data:{action:'redeem',token}});
  assert.equal(reused.status(),403,'Invitation is single use.');
  const listInv=await context.request.get(base+'/api/business-solutions/workspace-invitations?org='+org.id);
  assert.equal(listInv.status(),200);assert.ok(!JSON.stringify(await listInv.json()).includes(token),'Invite list never discloses token.');
  await inviteeContext.close();
  result.checks.push('Recipient-bound one-time workspace invitation verified');console.log('WORKSPACE_INVITATION_FIXTURE_OK');
  result.checks.push('Private summaries and cross-tenant membership authorization verified'); console.log('BUSINESS_HISTORY_FIXTURE_OK tenant and personal report isolation');
  const earlierKpi=await context.request.post(base+'/api/business-solutions/report-history',{headers:originHeaders,data:{...reportSummary,orgId:org.id,label:'Earlier KPI fixture',periodStart:'2026-11-01',snapshotDate:'2026-11-29',reports:[{id:'cash',title:'Cash',metrics:[['Revenue','₹800']]}]}});assert.equal(earlierKpi.status(),201);
  await memberPage.goto(base+'/business-solutions/data-workbench',{waitUntil:'domcontentloaded',timeout:120000});await memberPage.locator('[data-workbench-ready="true"]').waitFor();await memberPage.getByRole('button',{name:'Open report history',exact:true}).click();await memberPage.getByRole('combobox',{name:'Workspace',exact:true}).selectOption(org.id);
  const history=memberPage.getByRole('region',{name:'Saved KPI history',exact:true});await history.getByLabel('Saved KPI metric',{exact:true}).selectOption({label:'Cash · Revenue'});
  await history.getByText('Earlier KPI fixture',{exact:true}).waitFor();await history.getByText('+200 INR',{exact:true}).waitFor();
  assert.equal(await history.getByText('Private owner summary',{exact:true}).count(),0,'Personal owner summary absent in member team history');
  result.checks.push('Private saved KPI history compares non-overlapping equal-length same-unit observations; owner personal summary absent in member view');console.log('SAVED_KPI_HISTORY_FIXTURE_OK');
  await page.goto(base+'/business-solutions/data-workbench',{waitUntil:'domcontentloaded',timeout:120000});await page.locator('[data-workbench-ready="true"]').waitFor();await page.getByLabel('Import CSV, XLSX, TSV or JSON',{exact:true}).setInputFiles([{name:'saved-scope-invoices.csv',mimeType:'text/csv',buffer:Buffer.from('invoice_id,customer,project,invoice_date,due_date,amount,paid_to_date,direct_cost\nI1,C1,P1,2026-12-01,2026-12-20,1000,0,200')},{name:'saved-scope-expenses.csv',mimeType:'text/csv',buffer:Buffer.from('expense_id,date,category,amount\nE1,2026-12-01,Rent,100')},{name:'saved-scope-bills.csv',mimeType:'text/csv',buffer:Buffer.from('bill_id,vendor,due_date,amount,paid_to_date\nB1,V1,2026-12-20,250,0')}]);await page.getByLabel('Snapshot as of',{exact:true}).fill('2026-12-29');await page.getByRole('button',{name:/Validate & calculate connected reports/}).click();await page.locator('#report-payables').waitFor();await page.getByRole('button',{name:'Open report history',exact:true}).click();const selectSummary=page.getByText(/Choose saved summaries/);await selectSummary.click();await page.getByRole('button',{name:'Clear summary selection',exact:true}).click();const choices=page.getByRole('group',{name:'Reports to save'});await choices.locator('label').filter({hasText:'Supplier payment exposure'}).getByRole('checkbox').check();await page.getByLabel('Report summary label',{exact:true}).fill('Fixture selected report');await page.getByRole('button',{name:'Save summary',exact:true}).click();await page.getByText('Report summary saved. Raw worksheet rows were not sent.',{exact:true}).waitFor();const selectedPersonal=await context.request.get(base+'/api/business-solutions/report-history');assert.equal(selectedPersonal.status(),200);const selectedSaved=(await selectedPersonal.json()).snapshots.find(x=>x.label==='Fixture selected report');assert.ok(selectedSaved);assert.equal(selectedSaved.reports.length,1);assert.equal(selectedSaved.reports[0].id,'payables');assert.ok(!(await (await memberContext.request.get(base+'/api/business-solutions/report-history')).json()).snapshots.some(x=>x.label==='Fixture selected report'));result.checks.push('Explicit selected aggregate summary saved through actual UI; only chosen report persisted and other personal account denied');console.log('SELECTED_SAVED_REPORT_FIXTURE_OK');


  // Cross-device original source retention and strict tenant isolation. Synthetic data only.
  {
  const vault=base+'/api/business-solutions/datasets';
  const orderHeader='order_id,channel,sku,order_date,gross_sales,discounts,refunds,marketplace_fees,shipping_cost,ad_cost,net_cogs,expected_settlement,received_settlement';
  const sourceA=Buffer.from(orderHeader+'\nORD-A,Fixture channel,SKU-A,2026-11-02,1000,0,0,0,0,0,400,1000,1000');
  const sourceB=Buffer.from(orderHeader+'\nORD-B,Fixture channel,SKU-A,2026-12-02,1600,0,0,0,0,0,500,1600,1600');
  const inputA={orgId:org.id,label:'Fixture November orders',fileName:'november.csv',versionOf:null,periodStart:'2026-11-01',periodEnd:'2026-11-30',consent:'private-source-v1',content:sourceA.toString('base64')};
  const anonVault=await (await browser.newContext()).request.get(vault);assert.equal(anonVault.status(),401,'Anonymous source listing must fail');
  const profileSave=await context.request.patch(vault,{headers:originHeaders,data:{action:'profile',orgId:org.id,industry:'Fixture retail',natureOfWork:'Synthetic test only',currency:'INR'}});
  assert.equal(profileSave.status(),200);
  const rejectedConsent=await context.request.post(vault,{headers:originHeaders,data:{...inputA,consent:false}});assert.equal(rejectedConsent.status(),400);
  const rejectedOrigin=await context.request.post(vault,{headers:{Origin:'https://foreign.invalid'},data:inputA});assert.equal(rejectedOrigin.status(),403);
  const deniedMemberUpload=await memberContext.request.post(vault,{headers:originHeaders,data:inputA});assert.equal(deniedMemberUpload.status(),403);
  const createdA=await context.request.post(vault,{headers:originHeaders,data:inputA});assert.equal(createdA.status(),201,'Owner saves original CSV.');
  const entryA=(await createdA.json()).entry;
  const firstRow=await prisma.businessDataset.findUnique({where:{id:entryA.id}});
  assert.equal(firstRow.byteCount,sourceA.length);assert.notDeepEqual(Buffer.from(firstRow.ciphertext),sourceA,'Original is encrypted at rest.');
  const list=await context.request.get(vault+'?org='+org.id);assert.equal(list.status(),200);assert.ok(list.headers()['cache-control'].includes('no-store'));
  const listed=await list.json();assert.equal(listed.profile.industry,'Fixture retail');assert.equal(listed.entries.length,1);
  assert.ok(!('ciphertext'in listed.entries[0])&&!('nonce'in listed.entries[0])&&!('tag'in listed.entries[0]),'Listing cannot contain encrypted file material or key.');
  const memberRead=await memberContext.request.get(vault+'?org='+org.id+'&id='+entryA.id);
  assert.equal(memberRead.status(),200);assert.deepEqual(await memberRead.body(),sourceA,'Authorized member round-trips exact original bytes.');
  const foreignMember=await memberContext.request.get(vault+'?org='+memberOrgId+'&id='+entryA.id);assert.equal(foreignMember.status(),404,'Known source ID inaccessible from another tenant.');
  const foreignPlatformAdmin=await context.request.get(vault+'?org='+memberOrgId);assert.equal(foreignPlatformAdmin.status(),403,'Platform admin has no cross-tenant data privilege.');
  const deniedMemberMutation=await memberContext.request.patch(vault,{headers:originHeaders,data:{action:'archive',orgId:org.id,id:entryA.id}});assert.equal(deniedMemberMutation.status(),403);
  const fresh=await browser.newContext({viewport:{width:1280,height:760}});
  await fresh.route('**/*',r=>{const url=r.request().url();return url.startsWith(base+'/')||url.startsWith('data:')||url.startsWith('blob:')?r.continue():r.abort();});
  const freshPage=await fresh.newPage();await login(freshPage,adminEmail);
  await freshPage.goto(base+'/business-solutions/data-workbench',{waitUntil:'domcontentloaded'});
  await freshPage.locator('[data-workbench-ready="true"]').waitFor({state:'visible'});
  const vaultPanel=freshPage.getByRole('region',{name:'Private dataset workspace'});
  await vaultPanel.getByRole('button',{name:'Open private dataset library'}).click();
  const companySelect=vaultPanel.getByRole('combobox',{name:'Company workspace',exact:true});
  try{await companySelect.waitFor({state:'visible'});await companySelect.selectOption(org.id);}catch(error){console.log('PRIVATE_DATASET_FIXTURE_UI '+(await vaultPanel.innerText()).slice(0,1500));throw error;}
  await vaultPanel.getByRole('article').getByText('Fixture November orders · v1',{exact:true}).waitFor();
  console.log('PRIVATE_DATASET_FIXTURE_STEP saved v1 visible in fresh browser');
  // Original file saved from the actual UI as a separate immutable version.
  await vaultPanel.getByLabel('Original CSV, XLSX, TSV or JSON',{exact:true}).setInputFiles({name:'december.csv',mimeType:'text/csv',buffer:sourceB});
  await vaultPanel.getByLabel('Dataset label',{exact:true}).fill('Fixture December orders');
  await vaultPanel.getByRole('combobox',{name:'Version of an existing dataset (optional)',exact:true}).selectOption(entryA.id);
  await vaultPanel.getByLabel('Coverage starts (optional)',{exact:true}).fill('2026-12-01');
  await vaultPanel.getByLabel('Coverage ends (optional)',{exact:true}).fill('2026-12-31');
  await vaultPanel.getByRole('checkbox',{name:/I authorize storing this file/}).check();
  await vaultPanel.getByRole('button',{name:'Save private dataset'}).click();
  const cardA=vaultPanel.getByRole('article').filter({hasText:'Fixture November orders · v1'});
  const cardB=vaultPanel.getByRole('article').filter({hasText:'Fixture December orders · v2'});
  await cardB.waitFor({state:'visible'});
  console.log('PRIVATE_DATASET_FIXTURE_STEP v2 saved through actual file upload UI');
  const listB=await fresh.request.get(vault+'?org='+org.id);const savedB=(await listB.json()).entries.find(x=>x.version===2);
  assert.ok(savedB&&savedB.seriesId===entryA.seriesId);assert.equal(savedB.periodStart,'2026-12-01');
  // Scheduled reports use only the latest explicitly authorized saved CSV version.
  const scheduleAPI=base+'/api/business-solutions/report-schedules';
  const scheduleInput={action:'create',orgId:org.id,seriesId:savedB.seriesId,label:'Fixture recurring order summary',sourceSchema:'orders',cadence:'daily',firstDate:'2026-12-29',consent:'saved-source-report-schedule-v1',alertRule:{metric:'Net sales',operator:'below',threshold:'2000'}};
  assert.equal((await memberContext.request.post(scheduleAPI,{headers:originHeaders,data:scheduleInput})).status(),403,'Member cannot schedule a company report');
  assert.equal((await fresh.request.post(scheduleAPI,{headers:originHeaders,data:{...scheduleInput,consent:false}})).status(),400,'Explicit opt-in required');
  assert.equal((await fresh.request.post(scheduleAPI,{headers:originHeaders,data:{...scheduleInput,alertRule:{metric:'Unknown metric',operator:'below',threshold:'2000'}}})).status(),400,'Unsupported KPI cannot be scheduled');
  assert.equal((await memberContext.request.get(scheduleAPI+'?org='+org.id)).status(),403,'Ordinary member cannot read schedule alert history');
  const savedSchedule=await fresh.request.post(scheduleAPI,{headers:originHeaders,data:scheduleInput});assert.equal(savedSchedule.status(),201);
  const schedule=(await savedSchedule.json()).schedule;
  const execution=await fresh.request.post(scheduleAPI,{headers:originHeaders,data:{action:'runDue',orgId:org.id}});assert.equal(execution.status(),200);const worker=await execution.json();assert.equal(worker.created,1);
  const autoSummary=await prisma.businessReportSnapshot.findFirst({where:{orgId:org.id,label:scheduleInput.label}});
  assert.ok(autoSummary);assert.equal(autoSummary.snapshotDate,'2026-12-31');assert.equal(autoSummary.periodStart,'2026-12-01');
  assert.ok(autoSummary.reports[0].metrics.some(([k,v])=>k==='Net sales'&&v.includes('1,600')),'Worker uses latest version of saved source, not earlier or live data');
  assert.ok(!JSON.stringify(autoSummary.reports).includes('ORD-B'),'Only aggregate summary is stored, not source rows');
  const alertEvent=await prisma.businessReportScheduleAlert.findUnique({where:{snapshotId:autoSummary.id}});assert.ok(alertEvent);assert.equal(alertEvent.status,'TRIGGERED');assert.equal(alertEvent.unit,'INR');assert.ok(alertEvent.actual.includes('1,600'));assert.equal(alertEvent.threshold,'2000');
  await prisma.businessReportSchedule.update({where:{id:schedule.id},data:{nextRunAt:new Date('2026-12-29T00:00:00Z')}});
  const noDuplicate=await fresh.request.post(scheduleAPI,{headers:originHeaders,data:{action:'runDue',orgId:org.id}});assert.equal((await noDuplicate.json()).created,0);
  assert.equal(await prisma.businessReportSnapshot.count({where:{orgId:org.id,label:scheduleInput.label}}),1,'Repeated run skips unchanged source');
  assert.equal(await prisma.businessReportScheduleAlert.count({where:{scheduleId:schedule.id}}),1,'One alert per calculated new snapshot');
  const paused=await fresh.request.post(scheduleAPI,{headers:originHeaders,data:{action:'pause',orgId:org.id,id:schedule.id}});assert.equal(paused.status(),200);assert.equal((await paused.json()).schedule.enabled,false);
  const cronDenied=await fresh.request.get(base+'/api/cron/business-reports');assert.ok([401,403].includes(cronDenied.status()),'Worker requires internal authorization');
  result.checks.push('Scheduled aggregate report from latest version, explicit consent, tenant roles, deduplication, pause and internal worker authorization');console.log('SCHEDULED_REPORT_LOCAL_FIXTURE_OK');

  await vaultPanel.getByRole('button',{name:'Open report schedules'}).click();
  const schedulePanel=vaultPanel.getByRole('region',{name:'Recurring management report schedules'});
  await schedulePanel.getByText('Fixture recurring order summary',{exact:true}).waitFor();
  await schedulePanel.getByRole('button',{name:'Resume schedule'}).waitFor();
  await schedulePanel.getByText('Alert triggered',{exact:true}).waitFor();
  await schedulePanel.getByLabel('Saved CSV series').selectOption(savedB.seriesId);
  await schedulePanel.getByLabel('Schedule label').fill('Fixture UI threshold alert');
  await schedulePanel.getByLabel('First due date (UTC)').fill('2027-12-01');
  await schedulePanel.getByLabel('Alert metric').selectOption('Exceptions');
  await schedulePanel.getByLabel('Alert condition').selectOption('above');
  await schedulePanel.getByLabel('Alert threshold (number)').fill('1');
  await schedulePanel.getByRole('checkbox',{name:/I authorize creating aggregate report/}).check();
  await schedulePanel.getByRole('button',{name:'Save recurring schedule'}).click();
  await schedulePanel.getByText('Fixture UI threshold alert',{exact:true}).waitFor();
  const uiRule=await prisma.businessReportSchedule.findFirst({where:{orgId:org.id,label:'Fixture UI threshold alert'}});assert.deepEqual(uiRule.alertRule,{metric:'Exceptions',operator:'above',threshold:'1'});
  result.checks.push('Private KPI threshold creation through UI, actual triggered audit, unauthorized member denied, deduplicated new versions');console.log('KPI_ALERT_LOCAL_FIXTURE_OK');
  const [sourceDownload]=await Promise.all([freshPage.waitForEvent('download'),cardB.getByRole('button',{name:'Download source file',exact:true}).click()]);
  assert.deepEqual(await readFile(await sourceDownload.path()),sourceB,'The authenticated saved-source download preserves exact original bytes.');
  console.log('PRIVATE_DATASET_FIXTURE_STEP exact-byte source download verified');
  await cardA.getByRole('checkbox',{name:'Period A',exact:true}).check();
  await cardB.getByRole('checkbox',{name:'Period B',exact:true}).check();
  await vaultPanel.getByRole('button',{name:'Calculate period comparison'}).click();
  const comparisonTable=vaultPanel.getByRole('table');await comparisonTable.waitFor({state:'visible'});
  assert.match(await comparisonTable.innerText(),/Net sales/);assert.match(await comparisonTable.innerText(),/600 INR/);
  console.log('PRIVATE_DATASET_FIXTURE_STEP period comparison rendered expected delta');
  // Opening from a fresh browser restores data into the actual workbench.
  await cardA.getByRole('button',{name:'Open',exact:true}).click();
  await freshPage.getByRole('heading',{name:'02 · Check and map data'}).waitFor();
  assert.equal(await freshPage.getByLabel('Transaction period start').inputValue(),'2026-11-01');
  assert.equal(await freshPage.getByLabel('Snapshot as of').inputValue(),'2026-11-30');
  console.log('PRIVATE_DATASET_FIXTURE_STEP restored original source and coverage into Workbench');
  const freshLayoutResponse=await fresh.request.get(layoutAPI+'?org='+org.id);
  assert.equal(freshLayoutResponse.status(),200);
  assert.deepEqual((await freshLayoutResponse.json()).layout.pins,layoutPayload.pins,'Same account fresh device restores personal layout');
  await freshPage.getByRole('button',{name:/Validate & calculate connected reports/}).click();
  const kpiPanel=freshPage.getByRole('region',{name:'Build your KPI dashboard'});
  await kpiPanel.getByRole('button',{name:'Restore private company layout'}).click();
  await kpiPanel.getByText(/Private company layout restored with current calculated metrics/).waitFor();
  await kpiPanel.getByText('1 / 12 KPIs pinned',{exact:true}).waitFor();
  assert.ok(await kpiPanel.getByRole('heading',{name:'Net sales',exact:true}).count(),'Resolved saved metric exists in current report');
  result.checks.push('Private per-member company layout across fresh-device auth, actual recalculated KPI restore');console.log('PRIVATE_DASHBOARD_LAYOUT_CROSS_DEVICE_OK');
  const archivedA=await fresh.request.patch(vault,{headers:originHeaders,data:{action:'archive',orgId:org.id,id:entryA.id}});assert.equal(archivedA.status(),200);
  assert.equal((await fresh.request.get(vault+'?org='+org.id+'&id='+entryA.id)).status(),404,'Archived data must not be opened until restored.');
  assert.ok(await prisma.businessDataset.findUnique({where:{id:entryA.id}}),'Archive keeps original.');
  const restoredA=await fresh.request.patch(vault,{headers:originHeaders,data:{action:'restore',orgId:org.id,id:entryA.id}});assert.equal(restoredA.status(),200);
  assert.deepEqual(await (await fresh.request.get(vault+'?org='+org.id+'&id='+entryA.id)).body(),sourceA);
  const deletedA=await fresh.request.patch(vault,{headers:originHeaders,data:{action:'delete',orgId:org.id,id:entryA.id,confirmation:'DELETE'}});assert.equal(deletedA.status(),200);
  assert.equal(await prisma.businessDataset.findUnique({where:{id:entryA.id}}),null,'Delete removes ciphertext and metadata, not only frontend visibility.');
  assert.ok(await prisma.businessDataset.findUnique({where:{id:savedB.id}}),'Deleting version 1 leaves version 2.');
  assert.ok(await prisma.businessReportSnapshot.findUnique({where:{id:teamSummary}}),'Existing management summary unchanged.');
  const jsonOriginal=Buffer.from(JSON.stringify([{order_id:'JSON-FIXTURE',channel:'Fixture channel',sku:'SKU-J',order_date:'2026-12-05',gross_sales:1234,discounts:0,refunds:0,marketplace_fees:0,shipping_cost:0,ad_cost:0,net_cogs:400,expected_settlement:1234,received_settlement:1234}]));
  const tsvOriginal=Buffer.from(orderHeader.replace(/,/g,'\t')+'\nTSV-FIXTURE\tFixture channel\tSKU-T\t2026-12-06\t700\t0\t0\t0\t0\t0\t300\t700\t700');
  for(const [fileName,label,bytes,expected] of [['fixture-orders.json','Fixture JSON orders',jsonOriginal,'1,234'],['fixture-orders.tsv','Fixture TSV orders',tsvOriginal,'700']]){
   await vaultPanel.getByLabel('Original CSV, XLSX, TSV or JSON',{exact:true}).setInputFiles({name:fileName,mimeType:fileName.endsWith('.json')?'application/json':'text/tab-separated-values',buffer:bytes});
   await vaultPanel.getByLabel('Dataset label',{exact:true}).fill(label);await vaultPanel.getByLabel('Coverage starts (optional)',{exact:true}).fill('2026-12-01');await vaultPanel.getByLabel('Coverage ends (optional)',{exact:true}).fill('2026-12-31');await vaultPanel.getByRole('checkbox',{name:/I authorize storing this file/}).check();await vaultPanel.getByRole('button',{name:'Save private dataset'}).click();
   const card=vaultPanel.getByRole('article').filter({hasText:label});await card.waitFor();const [download]=await Promise.all([freshPage.waitForEvent('download'),card.getByRole('button',{name:'Download source file',exact:true}).click()]);assert.deepEqual(await readFile(await download.path()),bytes,'Original alternative format bytes remain exact');
   await card.getByRole('button',{name:'Open',exact:true}).click();await freshPage.locator('#data-mapping article').filter({has:freshPage.getByText(fileName,{exact:true})}).waitFor();await freshPage.getByRole('button',{name:/Validate & calculate connected reports/}).click();const report=freshPage.locator('#report-orders');await report.waitFor();assert.ok((await report.getByText('Net sales',{exact:true}).first().locator('..').innerText()).includes(expected),'Restored format calculated correct source metric');
  }
  result.checks.push('Original TSV and flat JSON saved using explicit consent, exact byte downloads, actual restored order report and existing tenant boundaries');console.log('PRIVATE_TABULAR_FORMAT_FIXTURE_OK');

  // Recurring manual marketplace report, using a fictional prepared CSV and actual authenticated controls.
  const commerceOriginal=Buffer.from('source_platform,store_channel,order_id,line_id,sku,order_date,currency,quantity,line_gross,line_discount,line_refund,allocated_fee,allocated_shipping,allocated_ad,allocated_cogs\nAmazon,Market,FAKE-ORDER-01,L1,S1,2026-12-02,INR,1,100,0,20,10,10,5,30');
  await vaultPanel.getByLabel('Original CSV, XLSX, TSV or JSON',{exact:true}).setInputFiles({name:'fixture-commerce.csv',mimeType:'text/csv',buffer:commerceOriginal});
  await vaultPanel.getByLabel('Dataset label',{exact:true}).fill('Fixture marketplace lines');
  await vaultPanel.getByLabel('Coverage starts (optional)',{exact:true}).fill('2026-12-01');
  await vaultPanel.getByLabel('Coverage ends (optional)',{exact:true}).fill('2026-12-29');
  await vaultPanel.getByRole('checkbox',{name:/I authorize storing this file/}).check();
  await vaultPanel.getByRole('button',{name:'Save private dataset'}).click();
  await vaultPanel.getByRole('article').filter({hasText:'Fixture marketplace lines'}).waitFor();
  const commerceEntry=(await (await fresh.request.get(vault+'?org='+org.id)).json()).entries.find(x=>x.label==='Fixture marketplace lines');
  assert.ok(commerceEntry);
  await schedulePanel.getByLabel('Saved CSV series').selectOption(commerceEntry.seriesId);
  await schedulePanel.getByLabel('Report calculation').selectOption('commerce_lines');
  await schedulePanel.getByLabel('Schedule label').fill('Fixture recurring marketplace');
  await schedulePanel.getByLabel('First due date (UTC)').fill('2026-12-29');
  await schedulePanel.getByLabel('Alert metric').selectOption('Distinct platform-store orders');
  await schedulePanel.getByLabel('Alert condition').selectOption('above');
  await schedulePanel.getByLabel('Alert threshold (number)').fill('0');
  await schedulePanel.getByRole('checkbox',{name:/I authorize creating aggregate report/}).check();
  await schedulePanel.getByRole('button',{name:'Save recurring schedule'}).click();
  await schedulePanel.getByText('Fixture recurring marketplace',{exact:true}).waitFor();
  await schedulePanel.getByRole('button',{name:'Run due reports now'}).click();
  await schedulePanel.getByText(/saved 1 new summaries/).waitFor();
  const commerceSchedule=await prisma.businessReportSchedule.findFirst({where:{orgId:org.id,label:'Fixture recurring marketplace'}});
  const commerceSnapshot=await prisma.businessReportSnapshot.findFirst({where:{orgId:org.id,label:'Fixture recurring marketplace'}});
  assert.ok(commerceSchedule&&commerceSnapshot);
  assert.equal(commerceSnapshot.reports[0].id,'commerce-line-profit');
  assert.ok(commerceSnapshot.reports[0].metrics.some(([k,v])=>k==='Distinct platform-store orders'&&v==='1'));
  assert.ok(!JSON.stringify(commerceSnapshot.reports).includes('FAKE-ORDER-01'));
  const commerceAlert=await prisma.businessReportScheduleAlert.findUnique({where:{snapshotId:commerceSnapshot.id}});
  assert.equal(commerceAlert?.status,'TRIGGERED');
  await prisma.businessReportSchedule.update({where:{id:commerceSchedule.id},data:{nextRunAt:new Date('2026-12-29T00:00:00Z')}});
  const unchangedMarketplace=await fresh.request.post(scheduleAPI,{headers:originHeaders,data:{action:'runDue',orgId:org.id}});
  assert.equal((await unchangedMarketplace.json()).created,0);
  assert.equal(await prisma.businessReportSnapshot.count({where:{orgId:org.id,label:'Fixture recurring marketplace'}}),1);
  result.checks.push('Recurring marketplace CSV report and KPI alert through authenticated browser, aggregate-only persistence and duplicate-source suppression');console.log('RECURRING_MARKETPLACE_REPORT_FIXTURE_OK');
  // Email opt-in is bound to the current verified account and never emails financial figures.
  const emailScheduleInput={action:'create',orgId:org.id,seriesId:commerceEntry.seriesId,label:'Fixture email notice',sourceSchema:'commerce_lines',cadence:'daily',firstDate:'2026-12-29',consent:'saved-source-report-schedule-v1',emailNoticeConsent:'private-report-ready-email-v1'};
  await prisma.user.update({where:{id:admin.id},data:{emailVerified:null}});
  assert.equal((await fresh.request.post(scheduleAPI,{headers:originHeaders,data:emailScheduleInput})).status(),400,'Unverified account cannot enable email');
  await prisma.user.update({where:{id:admin.id},data:{emailVerified:new Date()}});
  await schedulePanel.getByLabel('Saved CSV series').selectOption(commerceEntry.seriesId);
  await schedulePanel.getByLabel('Report calculation').selectOption('commerce_lines');
  await schedulePanel.getByLabel('Schedule label').fill('Fixture email notice');
  await schedulePanel.getByLabel('First due date (UTC)').fill('2026-12-29');
  await schedulePanel.getByLabel('Alert metric').selectOption('');
  await schedulePanel.getByRole('checkbox',{name:/Optional: send a generic report-ready notice/}).check();
  await schedulePanel.getByRole('checkbox',{name:/I authorize creating aggregate report/}).check();
  await schedulePanel.getByRole('button',{name:'Save recurring schedule'}).click();
  await schedulePanel.getByText('Fixture email notice',{exact:true}).waitFor();
  await schedulePanel.getByRole('button',{name:'Run due reports now'}).click();
  await schedulePanel.getByText(/saved 1 new summaries/).waitFor();
  const emailSchedule=await prisma.businessReportSchedule.findFirst({where:{orgId:org.id,label:'Fixture email notice'}});
  assert.equal(emailSchedule.emailRecipient,adminEmail);
  const notice=await prisma.businessReportNotice.findFirst({where:{scheduleId:emailSchedule.id}});
  assert.equal(notice.recipient,adminEmail);assert.equal(notice.status,'PENDING');assert.equal(notice.attempts,0);assert.equal(notice.acceptedAt,null);
  const schedulesResponse=await fresh.request.get(scheduleAPI+'?org='+org.id);
  assert.ok(!JSON.stringify(await schedulesResponse.json()).includes(adminEmail),'Recipient address must not be serialized to schedule list');
  await schedulePanel.getByRole('button',{name:'Turn off email notices'}).click();
  await schedulePanel.getByRole('button',{name:'Turn off email notices'}).waitFor({state:'hidden'});
  assert.equal((await prisma.businessReportNotice.findUnique({where:{id:notice.id}})).status,'CANCELLED');
  assert.equal((await prisma.businessReportSchedule.findUnique({where:{id:emailSchedule.id}})).emailConsentVersion,null);
  result.checks.push('Verified account email opt-in, generic private outbox, no delivery credentials, recipient not serialized, explicit opt-out cancels pending notice');console.log('PRIVATE_REPORT_EMAIL_OUTBOX_FIXTURE_OK');

  await fresh.close();
  result.checks.push('Private dataset actual UI save/version, fresh-device restore, period comparison, role/tenant isolation, encrypted bytes, archive/restore and true deletion');console.log('PRIVATE_DATASET_WORKSPACE_FIXTURE_OK');
  }

  await memberContext.close();
  // Verify real gated official workbook/PDF downloads using only the synthetic admin's entitled account and fictional workbook.
  await page.goto(base+'/business-solutions/data-workbench',{waitUntil:'domcontentloaded'});
  await page.locator('[data-workbench-ready="true"]').waitFor({state:'visible'});
  await page.getByRole('button',{name:'Explore fictional workbook'}).click();
  await page.getByRole('button',{name:/Validate & calculate connected reports/}).click();
  const [xlsxFile]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:/Export all reports XLSX/}).click()]);
  const xlsxBytes=await readFile(await xlsxFile.path());assert.equal(xlsxBytes.readUInt32LE(0),0x04034b50,'Official workbook valid ZIP signature');
  const [pdfFile]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:/Management summary PDF/}).click()]);
  const pdfBytes=await readFile(await pdfFile.path());assert.equal(pdfBytes.subarray(0,5).toString(),'%PDF-','Official management PDF signature');
  const pack=page.getByRole('region',{name:'Build your custom report pack'});
  await pack.getByRole('button',{name:'Clear selection'}).click();
  await pack.getByRole('checkbox').first().check();
  const [selectedFile]=await Promise.all([page.waitForEvent('download'),pack.getByRole('button',{name:/Export selected reports XLSX/}).click()]);
  const selectedBytes=await readFile(await selectedFile.path());assert.equal(selectedBytes.readUInt32LE(0),0x04034b50);
  const worksheetCount=bytes=>Object.keys(unzipSync(bytes)).filter(name=>/^xl\/worksheets\/sheet\d+\.xml$/.test(name)).length;
  assert.ok(worksheetCount(selectedBytes)>1&&worksheetCount(selectedBytes)<worksheetCount(xlsxBytes),'Selected workbook contains only selected report and its details, not every report');
  const [selectedPdf]=await Promise.all([page.waitForEvent('download'),pack.getByRole('button',{name:/Export selected summaries PDF/}).click()]);
  assert.equal((await readFile(await selectedPdf.path())).subarray(0,5).toString(),'%PDF-');
  result.checks.push('Selected report pack workbook contains fewer sheets and selected PDF downloads');console.log('CUSTOM_REPORT_PACK_EXPORT_FIXTURE_OK');
  result.checks.push('Entitled browser downloaded real workbook and management PDF');console.log('BUSINESS_EXPORT_FIXTURE_OK');
  // Synthetic approval only, on a disposable fixture account: no UPI transfer occurred or is inferred.
  const approvalContext=await browser.newContext({viewport:{width:1280,height:800}});await approvalContext.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());const approvalPage=await approvalContext.newPage();await login(approvalPage,memberEmail);
  const exportAccess=base+'/api/business-solutions/export-access';assert.equal((await (await approvalContext.request.get(exportAccess)).json()).allowed,false,'Free account cannot download official reports before a simulated approval');
  const approvalRef='FIXTURE-SIMULATED-APPROVAL-'+randomBytes(6).toString('hex').toUpperCase();
  await approvalPage.goto(base+'/checkout/pro',{waitUntil:'domcontentloaded',timeout:120000});await approvalPage.locator('[data-checkout-ready="true"]').waitFor();await approvalPage.getByLabel('UPI transaction reference',{exact:true}).fill(approvalRef);await approvalPage.getByRole('button',{name:'Submit payment reference'}).click();await approvalPage.getByText('Reference submitted. Premium access remains inactive until an administrator approves it.',{exact:true}).waitFor();
  assert.equal((await (await approvalContext.request.get(exportAccess)).json()).allowed,false,'Pending reference remains unentitled');
  const simulated=await prisma.paymentSubmission.findUnique({where:{transactionReference:approvalRef}});assert.equal(simulated.status,'PENDING');
  await page.goto(base+'/admin/payments',{waitUntil:'domcontentloaded'});const approvalCard=page.getByRole('article').filter({hasText:approvalRef});await approvalCard.getByRole('button',{name:'Approve',exact:true}).click();await page.getByText('Payment approved. Paid access now expires one calendar month from approval.',{exact:true}).waitFor();
  const updated=await prisma.paymentSubmission.findUnique({where:{id:simulated.id}});assert.equal(updated.status,'APPROVED');assert.ok(updated.expiresAt>updated.verifiedAt);assert.equal(await prisma.paymentAuditEvent.count({where:{paymentId:simulated.id}}),2);
  const plan=await prisma.user.findUnique({where:{id:member.id},select:{subscriptionPlan:true,subscriptionStatus:true,subscriptionExpiresAt:true}});assert.equal(plan.subscriptionPlan,'PRO');assert.equal(plan.subscriptionStatus,'ACTIVE');assert.equal(plan.subscriptionExpiresAt.toISOString(),updated.expiresAt.toISOString());assert.equal((await (await approvalContext.request.get(exportAccess)).json()).allowed,true,'Only local simulated manual approval changes paid entitlement');
  // Capture a clearly synthetic private inquiry through the actual contact form only.
  const feedback=await browser.newContext({viewport:{width:1280,height:800}});await feedback.route('**/*',r=>{const u=r.request().url();return u.startsWith(base+'/')||u.startsWith('data:')?r.continue():r.abort()});const feedbackPage=await feedback.newPage();
  await feedbackPage.goto(base+'/contact?service=Pilot%20feedback',{waitUntil:'domcontentloaded',timeout:120000});
  await feedbackPage.getByText(/Your feedback is for private review/).waitFor();
  await feedbackPage.locator('#name').fill('Synthetic fixture');await feedbackPage.locator('#email').fill('pilot-feedback-fixture@example.invalid');assert.equal(await feedbackPage.locator('#subject').inputValue(),'Pilot feedback');
  const feedbackText='Synthetic local test only; this is not real customer feedback.';await feedbackPage.locator('#message').fill(feedbackText);
  await feedbackPage.getByRole('button',{name:/Send Message/i}).click();await feedbackPage.getByRole('heading',{name:'Message sent',exact:true}).waitFor();
  const submitted=await pool.query('SELECT subject,message,status,ip FROM contact_inquiries WHERE email=$1',['pilot-feedback-fixture@example.invalid']);assert.deepEqual(submitted.rows,[{subject:'Pilot feedback',message:feedbackText,status:'UNREAD',ip:null}]);
  assert.ok([401,403].includes((await feedback.request.get(base+'/api/admin/inquiries')).status()),'Anonymous cannot see private feedback');
  assert.ok([401,403].includes((await approvalContext.request.get(base+'/api/admin/inquiries')).status()),'Member cannot see private feedback');await feedback.close();
  result.checks.push('Synthetic feedback path saves private DB inquiry, anonymous and member cannot read; no real review');
  console.log('PRIVATE_PILOT_FEEDBACK_FIXTURE_OK explicit private consent, actual durable save, no public testimonial');
  await approvalPage.goto(base+'/business-solutions/data-workbench?demo=1',{waitUntil:'domcontentloaded'});await approvalPage.locator('[data-workbench-ready="true"]').waitFor();await approvalPage.getByRole('heading',{name:/Connected outputs/}).waitFor();const [memberExport]=await Promise.all([approvalPage.waitForEvent('download'),approvalPage.getByRole('button',{name:/Export all reports XLSX/}).click()]);assert.equal((await readFile(await memberExport.path())).readUInt32LE(0),0x04034b50);await approvalContext.close();
  result.checks.push('Synthetic member Pro payment reference, approval, expiry and actual paid-gated export; no real transfer');
  console.log('MANUAL_CHECKOUT_APPROVAL_FIXTURE_OK synthetic pending denial, separate admin approval, expiry and member download; no payment');

  await context.close();
  console.log('ADMIN_FIXTURE_OK '+JSON.stringify(result));
} finally {
  await writeFile(join(output,'admin-report.json'),JSON.stringify(result,null,2));
  await browser?.close();
  if(process.platform==='win32'&&server.exitCode===null){try{execFileSync('taskkill.exe',['/PID',String(server.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});}catch{server.kill();}}else server.kill();
  await prisma.$disconnect();await pool.end();
}
