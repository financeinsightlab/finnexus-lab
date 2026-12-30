// Local anonymous synthetic fixture; no production credentials or network requests.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import net from 'node:net';
import {setTimeout as wait} from 'node:timers/promises';
const port=3445,base='http://127.0.0.1:'+port;
const probe=net.createServer();
await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(port,'127.0.0.1',resolve)});
await new Promise(resolve=>probe.close(resolve));
const require=createRequire(join(process.env.AUDIT_PLAYWRIGHT_DIR,'package.json'));
const {chromium}=require('playwright');
const env={};for(const key of ['PATH','Path','HOME','SystemRoot','WINDIR','TEMP','TMP','USERPROFILE','APPDATA','LOCALAPPDATA','ComSpec','PATHEXT'])if(process.env[key])env[key]=process.env[key];
Object.assign(env,{NODE_ENV:'development',NEXT_TELEMETRY_DISABLED:'1',DATABASE_URL:'postgresql://unused:unused@127.0.0.1:1/offline',AUTH_URL:base,AUTH_SECRET:'offline-test-placeholder',AUTH_TRUST_HOST:'true',NEXT_PUBLIC_APP_URL:base});
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','-H','127.0.0.1','-p',String(port)],{env,windowsHide:true,stdio:['ignore','inherit','inherit']});
let browser;
try{
 let ready=false;for(let i=0;i<100;i++){try{const res=await fetch(base+'/robots.txt',{signal:AbortSignal.timeout(5000)});await res.body?.cancel();if(res.ok){ready=true;break}}catch{}await wait(500)}
 assert.ok(ready,'Local fixture server must start');
 browser=await chromium.launch({headless:true,executablePath:process.env.AUDIT_CHROME_EXECUTABLE,args:['--disable-background-networking','--disable-component-update']});
 const context=await browser.newContext({viewport:{width:1000,height:800}});
 await context.route('**/*',r=>{const u=r.request().url();return u.startsWith(base+'/')||u.startsWith('data:')||u.startsWith('blob:')?r.continue():r.abort()});
 const page=await context.newPage();page.setDefaultTimeout(60000); page.on('pageerror',e=>console.error('Fixture browser error:',e.message));
 await page.goto(base+'/business-solutions/data-workbench',{waitUntil:'domcontentloaded',timeout:120000});
 await page.locator('[data-workbench-ready="true"]').waitFor();
 await page.locator('input[type=file]').first().setInputFiles({name:'fictional-control-test.csv',mimeType:'text/csv',buffer:Buffer.from('date,amount\n2026-01-01,0.10\n2026-03-01,0.20')});
 await page.getByRole('button',{name:'Inspect data quality'}).click();
 await page.getByLabel('Control total source file').selectOption('0');
 await page.getByLabel('Control date column').selectOption('date');
 await page.getByLabel('Control amount column').selectOption('amount');
 await page.getByLabel('First month').fill('2026-01');
 await page.getByLabel('Last month').fill('2026-03');
 await page.getByLabel('Expected record count').fill('2');
 await page.getByLabel('Expected source amount').fill('0.30');
 await page.getByRole('button',{name:'Reconcile independent totals'}).click();
 await page.getByText('Independent count and amount match',{exact:true}).waitFor();
 await page.getByText(/Months with no observed records: 2026-02/).waitFor();
 await page.getByLabel('Expected source amount').fill('0.31');
 await page.getByRole('button',{name:'Reconcile independent totals'}).click();
 await page.getByText('Review: independent totals differ',{exact:true}).waitFor();
 await page.getByText(/difference: -0.01/).waitFor();
 console.log('CONTROL_TOTAL_BROWSER_OK matching and mismatched amounts, missing month, independent count');
 await context.close();
}finally{
 if(browser)await browser.close();
 if(process.platform==='win32'&&child.pid){const stop=spawn('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});await new Promise(r=>stop.once('close',r))}
 else child.kill();
}