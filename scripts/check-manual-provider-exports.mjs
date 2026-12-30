// Synthetic input files only; run against a loopback disposable server.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
const base=new URL(process.env.LOCAL_TEST_BASE||'http://127.0.0.1:3427');
assert.equal(base.protocol,'http:');assert.ok(['127.0.0.1','localhost'].includes(base.hostname)&&base.port);
const require=createRequire(process.env.AUDIT_PLAYWRIGHT_DIR?join(process.env.AUDIT_PLAYWRIGHT_DIR,'package.json'):import.meta.url);
const {chromium}=require('playwright');
const browser=await chromium.launch({headless:true,...(process.env.AUDIT_CHROME_EXECUTABLE?{executablePath:process.env.AUDIT_CHROME_EXECUTABLE}:{})});
try{
 const context=await browser.newContext({viewport:{width:1280,height:820},acceptDownloads:true});
 await context.route('**/*',r=>{const u=r.request().url();return u.startsWith(base.origin+'/')||u.startsWith('data:')||u.startsWith('blob:')?r.continue():r.abort();});
 const page=await context.newPage();page.setDefaultTimeout(60000);
 await page.goto(base.origin+'/business-solutions/data-workbench',{waitUntil:'domcontentloaded',timeout:120000});
 await page.locator('[data-workbench-ready="true"]').waitFor();
 const guide=page.locator('#manual-provider-exports');await guide.locator('summary').click();
 const fixture=(name,body)=>({name,mimeType:'text/csv',buffer:Buffer.from(body)});
 for(const [provider,button,file,header] of [
  ['Amazon Seller Central','Actual marketplace settlement lines','settlement_transactions-template.csv','channel,settlement_line_id,order_id,payout_id,settlement_date,currency,settlement_amount'],
  ['Flipkart Seller','Expected order settlements','expected_settlement-template.csv','channel,order_id,order_date,due_date,currency,expected_amount'],
  ['QuickBooks Online','Source receivable balance snapshot (multi-currency)','open_receivable-template.csv','receivable_id,counterparty,document_date,due_date,open_amount,currency,snapshot_date']
 ]){
  const card=guide.locator('article').filter({has:page.getByRole('heading',{name:provider,exact:true})});
  await card.getByText('Manual export only',{exact:true}).waitFor();
  const [download]=await Promise.all([page.waitForEvent('download'),card.getByRole('button',{name:button+' ↓',exact:true}).click()]);
  assert.equal(download.suggestedFilename(),file);assert.equal(await readFile(await download.path(),'utf8'),header);
 }
 await page.getByLabel('Import CSV, XLSX, TSV or JSON').setInputFiles([
  fixture('synthetic-expected.csv','channel,order_id,order_date,due_date,currency,expected_amount\nAmazon demo,0009,2026-12-01,2026-12-05,INR,100.10\nFlipkart demo,0009,2026-12-01,2026-12-05,INR,55.05'),
  fixture('synthetic-settled.csv','channel,settlement_line_id,order_id,payout_id,settlement_date,currency,settlement_amount\nAmazon demo,0001,0009,P1,2026-12-05,INR,120.35\nAmazon demo,0002,0009,P1,2026-12-05,INR,-20.25\nFlipkart demo,0001,0009,P1,2026-12-05,INR,55.05'),
  fixture('synthetic-open.csv','receivable_id,counterparty,document_date,due_date,open_amount,currency,snapshot_date\n0001,Fictional party,2026-12-01,2026-12-15,10.25,USD,2026-12-31')
 ]);
 await page.getByText('Review 3 loaded datasets',{exact:true}).waitFor();
 await page.getByLabel('Transaction period start').fill('2026-12-01');
 await page.getByLabel('Snapshot as of').fill('2026-12-31');
 await page.getByRole('button',{name:'Validate & calculate connected reports'}).click();
 const output=page.getByRole('region',{name:'Connected business outputs'});
 await output.getByRole('heading',{name:'Order, marketplace and bank reconciliation',exact:true}).waitFor();
 await output.getByRole('heading',{name:'Open customer balances by currency',exact:true}).waitFor();
 await page.locator('#report-settlement-reconciliation').getByRole('cell',{name:'155.15',exact:true}).first().waitFor();
 await page.locator('#report-open-receivable').getByRole('cell',{name:'10.25',exact:true}).first().waitFor();
 console.log('LOCAL_PROVIDER_EXPORT_GUIDES_OK all 3 manual template downloads and normalized fictional settlement/open item calculations');
 await context.close();
}finally{await browser.close();}
