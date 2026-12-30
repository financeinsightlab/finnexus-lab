// Local-only synthetic browser fixture. No provider requests, real data or production auth.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join} from 'node:path';
const base=new URL(process.env.LOCAL_TEST_BASE||'http://127.0.0.1:3442');
assert.equal(base.protocol,'http:');assert.ok(['127.0.0.1','localhost'].includes(base.hostname)&&base.port);
const root=process.env.AUDIT_PLAYWRIGHT_DIR, require=createRequire(root?join(root,'package.json'):import.meta.url);
const {chromium}=require('playwright');
const browser=await chromium.launch({headless:true,...(process.env.AUDIT_CHROME_EXECUTABLE?{executablePath:process.env.AUDIT_CHROME_EXECUTABLE}:{})});
try{
 const context=await browser.newContext({viewport:{width:1280,height:820}});
 await context.route('**/*',r=>{const u=r.request().url();return u.startsWith(base.origin+'/')||u.startsWith('data:')||u.startsWith('blob:')?r.continue():r.abort()});
 const page=await context.newPage();page.setDefaultTimeout(60000);let connected=true,imported=0;
 const status=()=>({configured:true,signedIn:true,eligible:true,connected,organization:connected?'Demo Company (Global)':null,pilotOnly:true});
 await page.route('**/api/business-solutions/xero',async route=>{if(route.request().method()==='GET')return route.fulfill({json:status()});const body=route.request().postDataJSON();if(body.action==='disconnect'){connected=false;return route.fulfill({json:{disconnected:true,revoked:true}});}assert.equal(body.action,'import');assert.equal(body.consent,true);imported++;const payable=body.kind==='payable',head=(payable?'payable_id':'receivable_id')+',counterparty,document_date,due_date,open_amount,currency,snapshot_date';return route.fulfill({json:{name:'Xero demo '+body.kind,asOf:'2026-12-30',count:imported===3?0:1,csv:head+(imported===3?'':'\nfictional-A,party-X,2026-12-01,2026-12-20,125.45,USD,2026-12-30')}});});
 await page.goto(base.origin+'/business-solutions/data-workbench',{waitUntil:'domcontentloaded',timeout:120000});await page.locator('[data-workbench-ready="true"]').waitFor();await page.getByRole('button',{name:'Open data connectors'}).click();
 const panel=page.locator('article').filter({has:page.getByRole('heading',{name:'Xero - private read-only demo pilot'})});
 await panel.getByRole('button',{name:'Import Xero demo invoices'}).waitFor();assert.equal(await panel.getByRole('button',{name:'Import Xero demo invoices'}).isDisabled(),true);
 await panel.getByRole('checkbox').check();await panel.getByRole('button',{name:'Import Xero demo invoices'}).click();await page.getByText('Review 1 loaded datasets',{exact:true}).waitFor();
 await panel.getByRole('button',{name:'Import Xero demo bills'}).click();await page.getByText('Review 2 loaded datasets',{exact:true}).waitFor();
 await page.getByText('Xero Demo Company - fictional data only',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Validate & calculate connected reports'}).click();await page.getByText(/Fictional workbook.*Not real customer data/).waitFor();assert.ok(await page.locator('#report-results').count());
 await panel.getByRole('button',{name:'Import Xero demo bills'}).click();await panel.getByText('No open items returned. No empty ledger was created.').waitFor();await page.getByText('Review 2 loaded datasets',{exact:true}).waitFor();
 await panel.getByRole('button',{name:'Disconnect Xero demo'}).click();await panel.getByText('Xero demo disconnected and provider connection removed.').waitFor();assert.equal(imported,3);assert.equal(connected,false);
 console.log('LOCAL_XERO_PILOT_OK synthetic consent, invoices/bills import, report display, empty result, disconnect');await context.close();
}finally{await browser.close();}
