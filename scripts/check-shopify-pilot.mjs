// Exercise the actual workbench using synthetic connector responses; never contacts Shopify.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join} from 'node:path';
const base=new URL(process.env.LOCAL_TEST_BASE||'http://127.0.0.1:3426');
assert.equal(base.protocol,'http:');assert.ok(['127.0.0.1','localhost'].includes(base.hostname)&&base.port);
const root=process.env.AUDIT_PLAYWRIGHT_DIR;
const require=createRequire(root?join(root,'package.json'):import.meta.url);
const {chromium}=require('playwright');
const browser=await chromium.launch({headless:true,...(process.env.AUDIT_CHROME_EXECUTABLE?{executablePath:process.env.AUDIT_CHROME_EXECUTABLE}:{})});
try{
 const context=await browser.newContext({viewport:{width:1280,height:820}});
 await context.route('**/*',r=>{const u=r.request().url();return u.startsWith(base.origin+'/')||u.startsWith('data:')||u.startsWith('blob:')?r.continue():r.abort();});
 const page=await context.newPage();page.setDefaultTimeout(60000);
 let connected=true,imports=0,checks=0;
 const shop='fictional-dev.myshopify.com';
 await page.route('**/api/business-solutions/shopify',async route=>{
  const request=route.request();
  if(request.method()==='GET')return route.fulfill({json:{configured:true,signedIn:true,pilotOnly:true,eligible:true,shop,connected}});
  const data=request.postDataJSON();
  if(data.action==='check'){checks++;return route.fulfill({json:{shop}});}
  if(data.action==='disconnect'){connected=false;return route.fulfill({json:{disconnected:true}});}
  assert.equal(data.action,'import');assert.equal(data.consent,true);imports++;
  if(data.kind==='orders'&&imports===1)return route.fulfill({json:{name:'Fictional pilot orders',count:1,asOf:'2026-12-30',csv:'shopify_order_ref,shopify_currency,shopify_financial_status,shopify_created_date,shopify_order_total,shopify_refunded_amount,shopify_line_rows,shopify_line_quantity,shopify_cancelled\ngid://shopify/Order/1,INR,paid,2026-12-29,125,10,1,2,not marked'}});
  if(data.kind==='orders')return route.fulfill({json:{name:'Fictional empty orders',count:0,asOf:'2026-12-30',csv:'shopify_order_ref'}});
  return route.fulfill({json:{name:'Fictional pilot catalog',count:1,asOf:'2026-12-30',csv:'shopify_product_ref,shopify_product_title,shopify_product_status,shopify_product_updated_date\ngid://shopify/Product/1,Fictional chair,ACTIVE,2026-12-29'}});
 });
 await page.goto(base.origin+'/business-solutions/data-workbench',{waitUntil:'domcontentloaded',timeout:120000});
 await page.locator('[data-workbench-ready="true"]').waitFor();
 await page.getByRole('button',{name:'Open data connectors'}).click();
 const panel=page.locator('article').filter({has:page.getByRole('heading',{name:'Shopify · read-only test-store pilot'})});
 const consent=panel.getByRole('checkbox');
 const orders=panel.getByRole('button',{name:'Import recent test orders'}),products=panel.getByRole('button',{name:'Import product catalog'});
 await orders.waitFor();assert.ok(await orders.isDisabled());
 await panel.getByRole('button',{name:'Verify Shopify connection'}).click();
 await panel.getByText('Read-only Shopify store check passed.').waitFor();
 await consent.check();await orders.click();await page.getByText('Review 1 loaded datasets',{exact:true}).waitFor();
 await panel.getByText(/1 orders imported from the pilot store/).waitFor();
 assert.ok(await products.isDisabled());
 await consent.check();await products.click();await page.getByText('Review 2 loaded datasets',{exact:true}).waitFor();
 await panel.getByText(/1 products imported from the pilot store/).waitFor();
 await consent.check();await orders.click();await panel.getByText('No permitted orders were returned. No empty dataset has been added.').waitFor();
 await page.getByText('Review 2 loaded datasets',{exact:true}).waitFor();
 await page.getByRole('button',{name:/calculate.*report/i}).first().click();
 await page.getByRole('heading',{name:'Shopify order source review'}).waitFor();
 await page.getByRole('region',{name:'Connected business outputs'}).getByRole('heading',{name:'Shopify product catalog snapshot'}).waitFor();
 await panel.getByRole('button',{name:'Disconnect Shopify session'}).click();await panel.getByText(/Shopify session disconnected/).waitFor();
 assert.equal(imports,3);assert.equal(checks,1);assert.ok(await panel.getByRole('button',{name:'Authorize Shopify test store'}).isDisabled());
 console.log('LOCAL_SHOPIFY_PILOT_OK consent gate, synthetic API import, order and catalog reports, empty result preserved, disconnect');
 await context.close();
}finally{await browser.close();}
