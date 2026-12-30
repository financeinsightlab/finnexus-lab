// Combined local fixture; provider and auth responses are synthetic, never real data.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join} from 'node:path';
const base=new URL(process.env.LOCAL_TEST_BASE||'http://127.0.0.1:3442');
assert.equal(base.protocol,'http:');assert.ok(['127.0.0.1','localhost'].includes(base.hostname)&&base.port);
const root=process.env.AUDIT_PLAYWRIGHT_DIR,require=createRequire(root?join(root,'package.json'):import.meta.url);
const {chromium}=require('playwright');
const browser=await chromium.launch({headless:true,...(process.env.AUDIT_CHROME_EXECUTABLE?{executablePath:process.env.AUDIT_CHROME_EXECUTABLE}:{})});
try{
 const context=await browser.newContext({viewport:{width:1280,height:820}});
 await context.route('**/*',r=>{const u=r.request().url();return u.startsWith(base.origin+'/')||u.startsWith('data:')||u.startsWith('blob:')?r.continue():r.abort();});
 const page=await context.newPage();page.setDefaultTimeout(60000);
 const shop='fictional-dev.myshopify.com';let calls={shopify:0,xero:0};
 await page.route('**/api/business-solutions/xero',async route=>{if(route.request().method()==='GET')return route.fulfill({json:{configured:true,signedIn:true,eligible:true,connected:true,organization:'Demo Company (Global)',pilotOnly:true}});const input=route.request().postDataJSON();assert.equal(input.action,'import');assert.equal(input.consent,true);calls.xero++;return route.fulfill({json:{name:'Fictional Xero invoice sample',asOf:'2026-12-30',count:1,csv:'receivable_id,counterparty,document_date,due_date,open_amount,currency,snapshot_date\nfictional-xero,party-X,2026-12-01,2026-12-20,125.45,USD,2026-12-30'}});});
 await page.route('**/api/business-solutions/shopify',async route=>{if(route.request().method()==='GET')return route.fulfill({json:{configured:true,signedIn:true,eligible:true,connected:true,shop,pilotOnly:true}});const input=route.request().postDataJSON();assert.equal(input.action,'import');assert.equal(input.consent,true);calls.shopify++;return route.fulfill({json:{name:'Fictional Shopify order sample',asOf:'2026-12-30',count:1,csv:'shopify_order_ref,shopify_currency,shopify_financial_status,shopify_created_date,shopify_order_total,shopify_refunded_amount,shopify_line_rows,shopify_line_quantity,shopify_cancelled\ngid://shopify/Order/1,INR,paid,2026-12-29,125,10,1,2,not marked'}});});
 await page.goto(base.origin+'/business-solutions/data-workbench',{waitUntil:'domcontentloaded',timeout:120000});await page.locator('[data-workbench-ready="true"]').waitFor();await page.getByRole('button',{name:'Open data connectors'}).click();
 const xero=page.locator('article').filter({has:page.getByRole('heading',{name:'Xero - private read-only demo pilot'})});
 const shopify=page.locator('article').filter({has:page.getByRole('heading',{name:/Shopify.*read-only test-store pilot/})});
 await xero.getByRole('button',{name:'Import Xero demo invoices'}).waitFor();await shopify.getByRole('button',{name:'Import recent test orders'}).waitFor();
 await xero.getByRole('checkbox').check();await xero.getByRole('button',{name:'Import Xero demo invoices'}).click();await page.getByText('Xero Demo Company - fictional data only',{exact:true}).waitFor();await page.getByText('Review 1 loaded datasets',{exact:true}).waitFor();
 await shopify.getByRole('checkbox').check();await shopify.getByRole('button',{name:'Import recent test orders'}).click();await page.getByText('Clear the workspace before mixing real data or separate fictional connector pilots.',{exact:true}).waitFor();await page.getByText('Review 1 loaded datasets',{exact:true}).waitFor();
 const file=page.locator('input[type=file]').first();await file.setInputFiles({name:'fictional-local-file.csv',mimeType:'text/csv',buffer:Buffer.from('id,amount\nX,123')});await page.getByText('Clear fictional connector demo sources before importing actual files.',{exact:true}).waitFor();await page.getByText('Review 1 loaded datasets',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Clear local workspace'}).click();await page.getByText('Local source library cleared. Saved files are unchanged.',{exact:true}).waitFor();await shopify.getByRole('checkbox').check();await shopify.getByRole('button',{name:'Import recent test orders'}).click();await page.getByText('Shopify Test Store - fictional data only',{exact:true}).waitFor();await page.getByText('Review 1 loaded datasets',{exact:true}).waitFor();
 await xero.getByRole('checkbox').check();await xero.getByRole('button',{name:'Import Xero demo invoices'}).click();await page.getByText('Clear the workspace before mixing real data or separate fictional connector pilots.',{exact:true}).waitFor();await page.getByText('Review 1 loaded datasets',{exact:true}).waitFor();
 assert.deepEqual(calls,{xero:2,shopify:2});console.log('LOCAL_CONNECTOR_INTEGRATION_OK both panels, fictional label, isolation between pilots, manual import blocked, clear and switch');await context.close();
}finally{await browser.close();}
