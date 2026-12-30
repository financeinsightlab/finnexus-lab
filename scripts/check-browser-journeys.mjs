// Isolated CI only: never access production, real credentials or customer data.
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';

const base = 'http://127.0.0.1:3422';
const db = 'postgresql://unused:unused@127.0.0.1:1/offline';
const root = process.env.AUDIT_PLAYWRIGHT_DIR;
const require = createRequire(root ? join(root, 'package.json') : import.meta.url);
const { chromium } = require('playwright');
const output = '.browser-audit';
await mkdir(output, { recursive: true });
const env={};for(const key of ['PATH','Path','HOME','SystemRoot','WINDIR','TEMP','TMP','USERPROFILE','APPDATA','LOCALAPPDATA','ComSpec','PATHEXT'])if(process.env[key])env[key]=process.env[key];
Object.assign(env,{NODE_ENV:'production',NEXT_TELEMETRY_DISABLED:'1',DATABASE_URL:db,DIRECT_URL:db,AUTH_URL:base,AUTH_SECRET:'offline-test-placeholder',AUTH_TRUST_HOST:'true',NEXT_PUBLIC_APP_URL:base});
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3422'], {
  env,windowsHide:true,
  stdio: ['ignore', 'ignore', 'inherit'],
});
const paths = [
  '/', '/resources', '/learning-dashboard', '/business-solutions/dashboard', '/business-solutions',
  '/business-solutions/data-workbench', '/business-solutions/cash-profit', '/business-solutions/ecommerce-profit',
  '/business-solutions/planning', '/study', '/study/course', '/study/course/academy-excel', '/study/courses',
  '/pgdm', '/placement-day-war-room', '/tools', '/tools/financial-modelling', '/tools/dcf-valuation-model',
  '/research', '/insights', '/markets', '/markets/calendar', '/markets/sector-heatmap',
  '/markets/india', '/markets/global', '/markets/stocks', '/markets/forex', '/markets/commodities',
  '/markets/bonds', '/markets/derivatives', '/markets/economy', '/markets/news',
  '/company', '/predictions', '/predictions/ledger', '/tracker', '/data-lab', '/pricing', '/about',
  '/finance-terms', '/finance-terms/option-greeks', '/tools/wacc-calculator', '/tools/ratio-analyzer',
  '/research/generative-ai-financial-services-2026', '/pgdm/security-analysis-portfolio-management/risk-return-foundations',
  '/services', '/contact', '/terms', '/privacy', '/ask', '/financial-intelligence', '/data-freshness',
];
const screenshots = new Set(['/', '/learning-dashboard', '/business-solutions/dashboard', '/business-solutions/data-workbench', '/study', '/tools']);
const cases = [
  { name: 'desktop-light', width: 1280, height: 800, theme: 'light' },
  { name: 'desktop-dark', width: 1280, height: 800, theme: 'dark' },
  { name: 'mobile-light', width: 390, height: 844, theme: 'light' },
  { name: 'mobile-dark', width: 390, height: 844, theme: 'dark' },
];
const results = [];
let browser;
try {
  let ready = false;
  for (let i=0; i<60; i++) {
    try { const response = await fetch(base+'/robots.txt', { signal: AbortSignal.timeout(1000) }); await response.body?.cancel(); if(response.ok){ready=true;break;} } catch { /* starting */ }
    await wait(500);
  }
  assert.ok(ready, 'Isolated app did not start');
  browser = await chromium.launch({ headless: true,...(process.env.AUDIT_CHROME_EXECUTABLE?{executablePath:process.env.AUDIT_CHROME_EXECUTABLE}:{}),args:['--disable-background-networking','--disable-component-update'] });
  const runCase=async ({name,width,height,theme})=>{
    const context = await browser.newContext({ viewport: {width,height}, colorScheme: theme, reducedMotion: 'reduce', deviceScaleFactor: 1 });
    await context.addInitScript(t => { try { localStorage.setItem('theme', t) } catch { /* anonymous static frame */ } }, theme);
    await context.route('**/*', r => {
      const url = r.request().url();
      return url.startsWith(base + '/') || url.startsWith('data:') || url.startsWith('blob:') ? r.continue() : r.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    for (const path of paths) {
      try {
        const res = await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 25000 });
        await page.locator('h1').first().waitFor({state:'attached',timeout: 8000});
        await page.waitForLoadState('load',{timeout:20000});
        // Wait for theme class and stylesheet, then let color transitions settle.
        if(path !== '/study/courses') await page.waitForFunction(t=>document.documentElement.classList.contains(t),theme,{timeout:5000});
        else await page.waitForFunction(t=>document.documentElement.dataset.siteTheme===t,theme,{timeout:5000});
        await page.waitForTimeout(750);
        if(path==='/study/courses'&&name==='desktop-light'){
          const first=page.locator('.course-lesson-heading:visible').first();
          const homeHeading=await first.innerText();
          assert.equal(await page.locator('main > section.lesson:visible').count(),1,'Only the selected course lesson should be visible');
          assert.match(homeHeading,/Skill Academy/);
          await page.locator('aside label.navlink[for="r-m1"]').click();
          await page.locator('section#m1 .course-lesson-heading:visible').first().waitFor();
          assert.match(await page.locator('section#m1 .course-lesson-heading:visible').first().innerText(),/Module 01/);
          assert.equal(await page.locator('main > section.lesson:visible').count(),1,'Module navigation should hide inactive lessons');
          await page.locator('aside label.navlink[for="r-home"]').click();
          await page.locator('section#home .course-lesson-heading:visible').first().waitFor({state:'visible'});
          assert.equal(await page.locator('section#home .course-lesson-heading:visible').first().innerText(),homeHeading,'Home lesson text restored');
          assert.equal(await page.locator('#r-home').isChecked(),true,'Home radio selected');
          assert.equal(await page.locator('main > section.lesson:visible').count(),1,'Returning home hides inactive lessons');
          console.log('COURSE_SEMANTIC_NAV_OK existing lesson radio navigation and visible lesson headings retained');
        }
        const measured = await page.evaluate(() => {
          const rgb = s => { const match=s.match(/^rgba?\(([^)]+)\)$/); return match ? match[1].split(',').map(Number) : null };
          const luminance = a => a.slice(0,3).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((v,n,i)=>v+n*[.2126,.7152,.0722][i],0);
          const issue=[]; let checked=0;
          for (const el of document.querySelectorAll('body *')) {
            if (!Array.from(el.childNodes).some(n=>n.nodeType===3 && n.textContent.trim()) || el.closest('details:not([open]) :not(summary)')) continue;
            const box=el.getBoundingClientRect(); if(box.width<2||box.height<2) continue;
            const style=getComputedStyle(el); const fg=rgb(style.color); let bg=null,skip=false;
            for(let parent=el;parent;parent=parent.parentElement){
              const p=getComputedStyle(parent);
              if(p.visibility==='hidden'||p.display==='none'||Number(p.opacity)<.95||(!bg&&p.backgroundImage!=='none')){skip=true;break;}
              const b=rgb(p.backgroundColor);
              if(!bg&&b&&(b.length===3||b[3]===1))bg=b;
              else if(!bg&&b&&b[3]>0){skip=true;break;}
            }
            if(skip||!fg||!bg)continue;
            checked++;
            const a=luminance(fg),b=luminance(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
            const size=parseFloat(style.fontSize),threshold=size>=24||(size>=18.66&&Number(style.fontWeight)>=700)?3:4.5;
            if(ratio+0.01<threshold)issue.push({text:el.textContent.trim().slice(0,90),ratio:+ratio.toFixed(2),className: String(el.className).slice(0,150)});
          }
          const width=document.documentElement.clientWidth;
          const scrollWidth=Math.max(document.documentElement.scrollWidth,document.body.scrollWidth);
          const overflowElements=[];
          if(scrollWidth>width+2){for(const el of document.querySelectorAll('body *')){const b=el.getBoundingClientRect();if(b.width<2||b.height<2||b.right<=width+2)continue;let clipped=false;for(let parent=el.parentElement;parent&&parent!==document.body;parent=parent.parentElement){const p=getComputedStyle(parent);if(/auto|scroll|hidden|clip/.test(p.overflowX)&&parent.getBoundingClientRect().right<=width+2){clipped=true;break;}}if(!clipped)overflowElements.push({tag:el.tagName,className:String(el.className).slice(0,180),right:Math.round(b.right),width:Math.round(b.width),text:el.textContent.trim().slice(0,64)});if(overflowElements.length>=12)break;}}
          return { h1:document.querySelector('h1')?.textContent?.trim(),h1Count:document.querySelectorAll('h1').length,title:document.title,width,scrollWidth,overflow:Math.max(0,scrollWidth-width),overflowElements,theme:document.documentElement.className,checked,lowContrast:issue.length,contrastExamples:issue.slice(0,10) };
        });
        if (screenshots.has(path)) await page.screenshot({path:join(output,name+'-'+(path==='/'?'home':path.replace(/^\//,'').replaceAll('/','-'))+'.png'),animations:'disabled'});
        const row={case:name,path,status:res?.status(),...measured};
        results.push(row);
        console.log('BROWSER_AUDIT '+JSON.stringify(row));
        if(path==='/'&&name==='desktop-light'){
          assert.ok(await page.getByRole('heading',{name:/Choose your business problem/}).count(),'Home must lead with working products');
          assert.ok(await page.getByRole('link',{name:'Try the live demo free'}).isVisible(),'Demo must be obvious');
          assert.ok(await page.locator('a[href="/privacy"]').count(),'Homepage must link privacy');
          assert.equal(await page.getByRole('heading',{name:/Everything You Need to Become an Analyst/}).count(),0,'Learning belongs in the resource hub');
          await page.getByRole('link',{name:'Try the live demo free'}).click();
          await page.getByRole('heading',{name:/Connected outputs/}).waitFor({timeout:15000});
          assert.ok(await page.getByRole('button',{name:/Export CSV/}).count()>=7,'One-click demo must calculate real sample reports');
          assert.ok(await page.getByText('Fictional sample workbook',{exact:false}).count(),'Demo needs a fictional-data label');
          const pack=page.getByRole('region',{name:'Build your custom report pack'});
          await pack.getByRole('button',{name:'Clear selection'}).click();
          assert.ok(await pack.getByText(/0 of \d+ reports selected/).count(),'Report selection must clear');
          assert.equal(await pack.getByRole('button',{name:/Export selected reports XLSX/}).count(),0,'Empty packs cannot export');
          await pack.getByRole('checkbox').first().check();
          await pack.getByText(/1 of \d+ reports selected/).waitFor();
          await pack.getByRole('button',{name:/Export selected reports XLSX/}).click();
          await pack.getByText('Free viewing remains available.',{exact:false}).waitFor();
          const dashboard=page.getByRole('region',{name:'Build your KPI dashboard'});
          await dashboard.getByText('Choose metrics from current reports',{exact:true}).click();
          await dashboard.getByRole('checkbox').first().check();
          await dashboard.getByText('1 / 12 KPIs pinned',{exact:true}).waitFor();
          await dashboard.getByRole('button',{name:'Save layout to this browser'}).click();
          const storedLayout=await page.evaluate(()=>JSON.parse(localStorage.getItem('kunwar-business-dashboard-layout-v1')??'[]'));
          assert.equal(storedLayout.length,1);
          assert.deepEqual(Object.keys(storedLayout[0]).sort(),['metric','reportId'],'Only generic metric identifiers may be persisted');
          await dashboard.getByRole('button',{name:'Clear dashboard'}).click();
          await dashboard.getByText('0 / 12 KPIs pinned',{exact:true}).waitFor();
          await dashboard.getByRole('button',{name:'Restore saved layout'}).click();
          await dashboard.getByText('1 / 12 KPIs pinned',{exact:true}).waitFor();
          await dashboard.getByRole('button',{name:'Remove saved layout'}).click();
          console.log('CUSTOM_DASHBOARD_OK pin, no values stored, restore');

          console.log('BUSINESS_FIRST_JOURNEY_OK visible direct demo, calculated outputs and selected reports export gate');
        }
        if(path==='/business-solutions/planning'&&name==='mobile-light'){
          const ltv=page.getByRole('region',{name:'Customer lifetime contribution & CAC scenario'});
          await ltv.getByLabel(/Monthly contribution per active customer/).fill('100');
          await ltv.getByLabel(/Monthly retention assumption/).fill('50');
          await ltv.getByLabel(/Acquisition cost per customer/).fill('120');
          await ltv.getByLabel(/Forecast horizon/).fill('3');
          await ltv.getByLabel(/Annual discount rate/).fill('0');
          await ltv.getByRole('button',{name:'Calculate LTV scenario'}).click();
          await ltv.getByText('₹175',{exact:true}).waitFor();
          await ltv.getByText('2 month(s)',{exact:true}).waitFor();
          await ltv.getByLabel(/Monthly retention assumption/).fill('101');
          await ltv.getByRole('button',{name:'Calculate LTV scenario'}).click();
          await ltv.getByRole('alert').waitFor();
          console.log('CUSTOMER_LTV_SCENARIO_OK explicit assumptions and invalid rate rejected');
        }

        if(path==='/business-solutions/data-workbench'&&name==='mobile-light'){
          await page.getByRole('button',{name:'Explore fictional workbook'}).click();
          await page.getByRole('button',{name:/Validate & calculate connected reports/}).click();
          await page.getByRole('heading',{name:/Connected outputs/}).waitFor();
          const count=await page.getByRole('button',{name:/Export CSV/}).count();
          assert.ok(count>=7,'Expected seven connected output families');
          await page.getByRole('button',{name:/Export CSV/}).first().click();
          await page.getByText('Free viewing remains available.',{exact:false}).waitFor();
          console.log('BROWSER_WORKBENCH_OK reports='+count+' guest export locked');
          // Real operational drilldown, not merely demo metric cards.
          await page.getByText(/Invoice-level collection queue ·/).click();
          await page.getByLabel('Filter Invoice-level collection queue',{exact:true}).fill('KA-001');
          const queue=page.getByRole('region',{name:'Invoice-level collection queue table'});
          await queue.getByText('KA-001',{exact:true}).waitFor();
          assert.equal(await queue.locator('tbody tr').count(),1,'Filtering must find the actual invoice');
          await page.getByText(/SKU and channel profitability ·/).click();
          await page.getByRole('region',{name:'SKU and channel profitability table'}).getByText('SKU-101',{exact:true}).first().waitFor();
          console.log('BUSINESS_DRILLDOWN_OK invoice filter and SKU metrics');
          await page.getByLabel('Opening cash INR (required)',{exact:true}).fill('100000');
          await page.getByRole('button',{name:'Calculate cash scenarios'}).click();
          await page.getByRole('heading',{name:'Compare projected cash positions'}).waitFor();
          const forecast=page.getByRole('region',{name:'Weekly cash forecast comparison'});
          assert.equal(await forecast.locator('tbody tr').count(),13,'Expected 13 forecast weeks');
          await page.getByText('Explore charts and KPI targets',{exact:true}).click();
          await page.getByText('Check a KPI against your own target',{exact:true}).waitFor();
          await page.getByLabel('Target (INR)',{exact:true}).fill('100000');
          await page.getByText('Target met',{exact:true}).waitFor();
          console.log('BUSINESS_FORECAST_AND_TARGET_OK 13 weeks and real metric target');
          // Use actual local source files rather than changing the example or importing live provider data.
          await page.getByRole('button',{name:'Clear local workspace'}).click();
          // Local Tally XML adapter: entirely fictional month-end closing balances, no live accounting provider.
          await page.getByRole('button',{name:'Import Tally closing balances'}).click();
          await page.getByLabel('Tally XML file',{exact:true}).setInputFiles({name:'fixture-tally.xml',mimeType:'application/xml',buffer:Buffer.from('<ENVELOPE><HEADER><STATUS>1</STATUS></HEADER><BODY><DATA><COLLECTION><LEDGER NAME="Fixture Cash"><PARENT>Cash-in-hand</PARENT><CLOSINGBALANCE>-1250.50</CLOSINGBALANCE></LEDGER><LEDGER NAME="Fixture Capital"><PARENT>Capital Account</PARENT><CLOSINGBALANCE>1250.50</CLOSINGBALANCE></LEDGER></COLLECTION></DATA></BODY></ENVELOPE>')});
          await page.getByLabel('Tally closing month',{exact:true}).fill('2026-12');
          await page.getByRole('checkbox',{name:/I confirm this is one company/}).check();
          await page.getByRole('button',{name:'Preview Tally closing balances'}).click();
          await page.getByText('2 ledger rows validated · 2026-12-31',{exact:true}).waitFor();
          await page.getByRole('button',{name:'Add prepared Tally trial balance'}).click();
          await page.getByText(/Prepared Tally trial balance added locally/).waitFor();
          await page.getByRole('button',{name:/Validate & calculate connected reports/}).click();
          await page.getByRole('heading',{name:'Prepared ledger-wise trial balance review',exact:true}).waitFor();
          await page.locator('summary').filter({hasText:'Ledger closing balance source evidence'}).click();
          const tallyEvidence=page.getByRole('region',{name:'Ledger closing balance source evidence table'});
          await tallyEvidence.getByText('Fixture Cash',{exact:true}).waitFor();
          assert.equal(await tallyEvidence.locator('tbody tr').count(),2);
          console.log('TALLY_LOCAL_EXPORT_FIXTURE_OK two balanced fictional ledger rows');
          await page.getByRole('button',{name:'Clear local workspace'}).click();
          await page.getByLabel('Import CSV, XLSX, TSV or JSON',{exact:true}).setInputFiles([
           {name:'expected.csv',mimeType:'text/csv',buffer:Buffer.from('channel,order_id,order_date,due_date,currency,expected_amount\nStore,A,2026-12-01,2026-12-05,INR,100')},
           {name:'settled.csv',mimeType:'text/csv',buffer:Buffer.from('channel,settlement_line_id,order_id,payout_id,settlement_date,currency,settlement_amount\nStore,L1,A,P1,2026-12-03,INR,40\nStore,L2,A,P1,2026-12-04,INR,20')},
           {name:'bank.csv',mimeType:'text/csv',buffer:Buffer.from('channel,bank_transaction_id,payout_id,bank_date,currency,bank_amount\nStore,B1,P1,2026-12-05,INR,55')}
          ]);
          await page.getByText(/3 dataset\(s\) loaded/).waitFor();
          await page.getByLabel('Snapshot as of',{exact:true}).fill('2026-12-29');
          await page.getByRole('button',{name:/Validate & calculate connected reports/}).click();
          await page.getByRole('heading',{name:'Order, marketplace and bank reconciliation'}).waitFor();
          await page.getByText(/Order-level reconciliation queue ·/).click();
          const reconciliation=page.getByRole('region',{name:'Order-level reconciliation queue table'});
          await reconciliation.getByText('Overdue, partial settlement',{exact:true}).waitFor();
          await page.getByText(/Bank payout reconciliation queue ·/).click();
          await page.getByRole('region',{name:'Bank payout reconciliation queue table'}).getByText('Amount difference',{exact:true}).waitFor();
          await page.getByRole('button',{name:'Open data connectors'}).click();
          await page.getByRole('heading',{name:'Zoho Books · read-only open balances'}).waitFor();
          await page.getByText('Site setup required. Use an exported open-items ledger meanwhile.',{exact:true}).waitFor();
          console.log('SETTLEMENT_WORKBENCH_FIXTURE_OK multi-file upload, partial settlement, bank difference and honest provider setup');
          await page.getByRole('button',{name:'Clear local workspace'}).click();
          const guide=page.getByText('Choose a business workflow & get free templates',{exact:true});
          await guide.click();
          await page.getByRole('heading',{name:'Driver-based financial scenarios',exact:true}).waitFor();
          const [template]=await Promise.all([page.waitForEvent('download'),page.getByRole('article').filter({has:page.getByRole('heading',{name:'Driver-based financial scenarios',exact:true})}).getByRole('button',{name:/Required · Opening financial position for driver plan/}).click()]);
          assert.equal(template.suggestedFilename(),'plan_opening-template.csv');
          await guide.click();
          await page.getByLabel('Import CSV, XLSX, TSV or JSON',{exact:true}).setInputFiles([
           {name:'orders.csv',mimeType:'text/csv',buffer:Buffer.from('order_id,channel,sku,order_date,gross_sales,discounts,refunds,marketplace_fees,shipping_cost,ad_cost,net_cogs,expected_settlement,received_settlement\nA,Store,SKU,2026-12-01,100.01,0,0,10,5,10,20,60,60\nB,Store,SKU,2026-12-02,50,0,0,2,3,0,15,40,40')},
           {name:'credits.csv',mimeType:'text/csv',buffer:Buffer.from('sales_channel,order_id,marketing_channel,campaign,weight_bps\nStore,A,Search,Alpha,3333\nStore,A,Social,Beta,6667')},
           {name:'spend.csv',mimeType:'text/csv',buffer:Buffer.from('spend_id,spend_date,marketing_channel,campaign,spend_inr\nS1,2026-12-01,Search,Alpha,10\nS2,2026-12-02,Social,Beta,20')},
           {name:'opening.csv',mimeType:'text/csv',buffer:Buffer.from('opening_month,opening_cash_inr,opening_receivables_inr,opening_inventory_inr,opening_payables_inr\n2026-12,1000,100,50,25')},
           {name:'drivers.csv',mimeType:'text/csv',buffer:Buffer.from('scenario,month,units,unit_price_inr,cogs_bps,payroll_inr,other_opex_inr,depreciation_inr,interest_inr,tax_bps,dso_days,dio_days,dpo_days,capex_inr,net_financing_inr\nbase,2027-01,100,10,4000,100,50,20,10,2500,31,0,0,40,100\nupside,2027-01,120,10,4000,100,50,20,10,2500,31,0,0,40,100')}
          ]);
          await page.getByText(/5 dataset\(s\) loaded/).waitFor();
          await page.getByLabel('Transaction period start',{exact:true}).fill('2026-12-01');
          await page.getByLabel('Snapshot as of',{exact:true}).fill('2026-12-29');
          await page.getByRole('button',{name:/Validate & calculate connected reports/}).click();
          await page.getByRole('heading',{name:'Campaign attribution and contribution'}).waitFor();
          await page.getByText(/Orders without supplied attribution ·/).click();
          await page.getByRole('region',{name:'Orders without supplied attribution table'}).getByText('B',{exact:true}).waitFor();
          await page.getByRole('heading',{name:'Rolling driver-based financial and cash plan'}).waitFor();
          await page.getByText(/Monthly working capital and cash bridge ·/).click();
          const bridge=page.getByRole('region',{name:'Monthly working capital and cash bridge table'});
          await bridge.getByText('upside',{exact:true}).waitFor();
          assert.equal(await bridge.locator('tbody tr').count(),2);
          await page.getByText('Schedule a recurring financial review',{exact:true}).click();
          await page.getByLabel('First review date',{exact:true}).fill('2027-01-15');
          const [scheduleFile]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download review calendar (.ics)'}).click()]);
          const scheduleText=await readFile(await scheduleFile.path(),'utf8');
          assert.ok(scheduleText.includes('RRULE:FREQ=MONTHLY')&&scheduleText.includes('DTSTART;VALUE=DATE:20270115'));
          console.log('WORKFLOW_PLAN_ATTRIBUTION_CALENDAR_OK templates available before data, actual report inputs and review reminder');

        }
      }catch(error){ const row={case:name,path,error:String(error)};results.push(row);console.log('BROWSER_AUDIT_ERROR '+JSON.stringify(row)); }
    }
    await context.close();
  };
  if(process.env.AUDIT_SERIAL==='1'){for(const c of cases)await runCase(c);}else await Promise.all(cases.map(runCase));
  await writeFile(join(output,'report.json'),JSON.stringify(results,null,2));
  // Normal-motion regression: overlays must scroll independently with real input.
  for (const mobile of [false,true]) {
    const context=await browser.newContext({viewport:mobile?{width:390,height:540}:{width:1280,height:460},hasTouch:mobile,isMobile:mobile,reducedMotion:'no-preference',colorScheme:mobile?'dark':'light'});
    await context.route('**/*',r=>{const u=r.request().url();return u.startsWith(base+'/')||u.startsWith('data:')||u.startsWith('blob:')?r.continue():r.abort()});
    const page=await context.newPage();page.setDefaultTimeout(15000);
    await page.goto(base+'/',{waitUntil:'domcontentloaded'});
    const checkScroll=async(region,label)=>{
      await region.waitFor({state:'visible'});
      await region.evaluate(e=>{e.scrollTop=0});
      assert.ok(await region.evaluate(e=>e.scrollHeight>e.clientHeight),label+' must overflow in a short viewport');
      const box=await region.boundingBox();
      const x=Math.round(box.x+box.width/2), y=Math.round(box.y+box.height/2);
      if(mobile){
        const cdp=await context.newCDPSession(page);
        const swipe=async(direction)=>{
          const distance=Math.min(Math.floor(box.height*.35),110);
          await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:y+direction*distance}]});
          for(let i=1;i<=8;i++){
            await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(y+direction*distance-2*direction*distance*i/8)}]});
            await wait(40);
          }
          await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await wait(400);
        };
        await swipe(1);const down=await region.evaluate(e=>e.scrollTop);assert.ok(down>0,label+' touch scroll down');
        await swipe(-1);assert.ok(await region.evaluate(e=>e.scrollTop)<down,label+' touch scroll up');
        await cdp.detach();
      }else{
        await page.mouse.move(x,y);await page.mouse.wheel(0,450);await wait(350);
        const down=await region.evaluate(e=>e.scrollTop);assert.ok(down>0,label+' wheel scroll down');
        await page.mouse.wheel(0,-500);await wait(350);assert.ok(await region.evaluate(e=>e.scrollTop)<down,label+' wheel scroll up');
      }
      console.log('SCROLL_PANEL_OK '+label);
    };
    if(mobile){
      await page.getByRole('button',{name:'Open menu'}).click();
      await wait(350);
      const nav=page.getByRole('region',{name:'Mobile navigation links'});
      await checkScroll(nav,'Mobile navigation touch');
      await page.getByText('Search anything…',{exact:true}).click();
    }else{
      await page.getByRole('button',{name:'Search (Ctrl+K)'}).click();
    }
    const search=page.getByRole('region',{name:'Search results'});
    await checkScroll(search,mobile?'Mobile search touch':'Desktop search wheel');
    assert.equal(await page.locator('body').getAttribute('data-scroll-locked'),'true');
    await page.getByRole('button',{name:'Close search'}).click();
    await page.waitForFunction(()=>!document.body.hasAttribute('data-scroll-locked'));
    await context.close();
  }

  const broken=results.filter(r=>r.error||r.status!==200||!r.h1||r.h1Count!==1);
  console.log('BROWSER_AUDIT_SUMMARY '+JSON.stringify({checks:results.length,broken:broken.length,overflow:results.filter(r=>r.overflow>2).map(({case:c,path,overflow})=>({case:c,path,overflow})),contrast:results.filter(r=>r.lowContrast>0).map(({case:c,path,lowContrast})=>({case:c,path,lowContrast}))}));
  assert.deepEqual(broken,[],'Public browser journeys must render successfully');
  assert.deepEqual(results.filter(r=>r.lowContrast>0).map(({case:c,path,lowContrast,contrastExamples})=>({case:c,path,lowContrast,contrastExamples})),[],'Measured opaque-background text must meet WCAG contrast thresholds');
  assert.deepEqual(results.filter(r=>r.overflow>2).map(({case:c,path,overflow,overflowElements})=>({case:c,path,overflow,overflowElements})),[],'No page-level horizontal overflow; wide tables and charts must use local scrolling');
}finally{
  await browser?.close();
  if(server.exitCode===null){if(process.platform==='win32'){try{execFileSync('taskkill.exe',['/PID',String(server.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});}catch{server.kill();}}else server.kill();}
}
