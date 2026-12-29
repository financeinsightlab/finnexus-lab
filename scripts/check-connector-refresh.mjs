// Run against a disposable local server only. Provider responses are synthetic.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join} from 'node:path';
const base=new URL(process.env.LOCAL_TEST_BASE||'http://127.0.0.1:3425');
assert.equal(base.protocol,'http:','Only local HTTP fixture server allowed');
assert.ok(['127.0.0.1','localhost'].includes(base.hostname)&&base.port,'Refuse non-loopback pages');
const origin=base.origin;
const root=process.env.AUDIT_PLAYWRIGHT_DIR;
const require=createRequire(root?join(root,'package.json'):import.meta.url);
const {chromium}=require('playwright');
const browser=await chromium.launch({headless:true,...(process.env.AUDIT_CHROME_EXECUTABLE?{executablePath:process.env.AUDIT_CHROME_EXECUTABLE}:{})});
try{
const context=await browser.newContext({viewport:{width:1280,height:820}});
await context.route('**/*',r=>{const u=r.request().url();return u.startsWith(origin+'/')||u.startsWith('data:')||u.startsWith('blob:')?r.continue():r.abort()});
const page=await context.newPage();page.setDefaultTimeout(60000);
  // Browser-only connector stubs. Never call a provider or change production auth.
  let googleImports=0,zohoImports=0,googleStatusChecks=0,zohoStatusChecks=0;
  await page.route('**/api/business-solutions/google-sheets',async route=>{
    const request=route.request();
    if(request.method()==='GET'){googleStatusChecks++;return route.fulfill({json:{configured:true,signedIn:true,connected:true,pilotOnly:true,eligible:true}});}
    const body=request.postDataJSON();
    assert.equal(body.action,'import');
    googleImports++;
    if(googleImports===3)return route.fulfill({status:429,json:{error:'Fixture rate limit'}});
    const csv='order_id,customer_id,date,net_sales,contribution,acquisition_cost\nG1,P1,2026-12-29,100,30,10'+(googleImports>1?'\nG2,P1,2026-12-29,200,60,0':'');
    return route.fulfill({json:{name:'Fictional Google worksheet',csv}});
  });
  await page.route('**/api/business-solutions/zoho-books',async route=>{
    const request=route.request();
    if(request.method()==='GET'){zohoStatusChecks++;return route.fulfill({json:{configured:true,signedIn:true,connected:true,region:'IN'}});}
    const body=request.postDataJSON();
    if(body.action==='organizations')return route.fulfill({json:{organizations:[{id:'fixture-org',name:'Fictional organization'}]}});
    assert.equal(body.action,'import');zohoImports++;
    return route.fulfill({json:{name:'Fictional Zoho open bills',asOf:'2026-12-29',count:zohoImports,csv:'bill_id,vendor,due_date,amount,paid_to_date\nZ1,Vendor,2026-12-29,100,0'+(zohoImports>1?'\nZ2,Vendor,2026-12-29,200,0':'')}});
  });
  await page.goto(origin+'/business-solutions/data-workbench',{waitUntil:'domcontentloaded',timeout:120000});
  await page.locator('[data-workbench-ready="true"]').waitFor();
  await page.getByRole('button',{name:'Open data connectors'}).click();
  await page.getByLabel('Spreadsheet URL or ID').fill('synthetic-sheet-id');
  await page.getByLabel('Worksheet tab name').fill('Fixture');
  await page.getByRole('button',{name:'Import selected worksheet'}).click();
  await page.getByText('Review 1 loaded datasets',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Refresh previously imported worksheet'}).click();
  await page.getByText(/Worksheet refreshed in the temporary workspace/).waitFor();
  await page.getByText('Review 1 loaded datasets',{exact:true}).waitFor();
  assert.equal(googleImports,2);
  await page.getByRole('button',{name:'Check Google connection status'}).click();
  await page.getByText('Google Sheets session is connected.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'List permitted organizations'}).click();
  await page.getByRole('button',{name:'Import open bills'}).click();
  await page.getByText('Review 2 loaded datasets',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Refresh last open-balance snapshot'}).click();
  await page.getByText(/2 open documents refreshed as of/).waitFor();
  await page.getByText('Review 2 loaded datasets',{exact:true}).waitFor();
  assert.equal(zohoImports,2);
  await page.getByRole('button',{name:'Check Zoho connection status'}).click();
  await page.getByText('Zoho session is connected.',{exact:true}).waitFor();
  await page.getByText(/Source:.*google-sheets.*1 manual refresh/).waitFor();
  await page.getByText(/Source:.*zoho-books.*1 manual refresh/).waitFor();
  await page.getByRole('button',{name:'Refresh previously imported worksheet'}).click();
  await page.getByText('Fixture rate limit',{exact:true}).waitFor();
  await page.getByText('Review 2 loaded datasets',{exact:true}).waitFor();
  const history=page.locator('details').filter({hasText:'Session connection and refresh history'}).first();
  await history.locator('summary').click();
  await history.getByText('Error',{exact:true}).waitFor();
  assert.equal(googleImports,3);assert.ok(googleStatusChecks>=2&&zohoStatusChecks>=2, "Mock status responses must actually have been used");
  console.log('LOCAL_SOURCE_REFRESH_OK explicit Google and Zoho refresh, connection health, accurate provenance, only matching temporary snapshots replaced');

await context.close();
}finally{await browser.close();}
