import {describe,expect,it} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ProviderExportGuide from '@/components/business-solutions/ProviderExportGuide';
import {PROVIDER_EXPORT_GUIDES} from '@/lib/business-provider-export-guides';
import {SCHEMAS,calculateConnected,identifyDataset} from '@/lib/business-data-workbench';
import {tabularToCSV} from '@/lib/business-tabular-formats';
import {applySourceMapping} from '@/lib/business-source-mapping';
import {prepareAccountingOpenItems,type AccountingOpenOptions} from '@/lib/business-accounting-open-prep';
import {OPEN_RECEIVABLE_COLUMNS,openItemSnapshot} from '@/lib/business-consolidation';
import {reconcileSettlements,EXPECTED_SETTLEMENT_COLUMNS,SETTLEMENT_TRANSACTION_COLUMNS,BANK_PAYOUT_COLUMNS} from '@/lib/business-settlement-reconciliation';
import {COMMERCE_LINE_COLUMNS,commerceLineProfit} from '@/lib/business-commerce-line-profit';
import {TRIAL_BALANCE_COLUMNS,trialBalanceReview} from '@/lib/business-trial-balance';

describe('Manual provider exports reuse the existing, verified report contracts',()=>{
 it('renders the three manual guides with actual template schemas and official references, not a live connector',()=>{
  const html=renderToStaticMarkup(createElement(ProviderExportGuide,{onTemplate:()=>{}}));
  expect(html).toContain('not provider-native headers');
  for(const guide of PROVIDER_EXPORT_GUIDES){
   expect(html).toContain(guide.provider);
   expect(html).toContain(new URL(guide.sourceUrl).hostname);
   for(const role of guide.templates){const schema=SCHEMAS.find(s=>s.id===role);expect(schema).toBeTruthy();expect(schema?.columns.length).toBeGreaterThan(0);}
  }
  expect(PROVIDER_EXPORT_GUIDES).toHaveLength(3);
  expect(html).not.toContain('Connect Amazon');
 });
 it('maps synthetic seller detail TSV columns without changing identifiers or signed amounts and reconciles by store/currency',()=>{
  const prepared=tabularToCSV('store\tline ref\torder ref\tpayout ref\tactual date\tccy\tsigned value\nAmazon demo\t0001\t0009\tP1\t2026-12-05\tINR\t120.35\nAmazon demo\t0002\t0009\tP1\t2026-12-05\tINR\t-20.25\nAmazon demo\t0003\t\tP1\t2026-12-05\tINR\t-5.10\nFlipkart demo\t0001\t0009\tP1\t2026-12-05\tINR\t55.05','tsv');
  // Example column labels are invented; the user must verify the meanings in an authorized real export.
  const mapped=applySourceMapping(prepared,['store','line_ref','order_ref','payout_ref','actual_date','ccy','signed_value'].map((source,i)=>({source,target:SETTLEMENT_TRANSACTION_COLUMNS[i]})));
  expect(identifyDataset(mapped).compatibility.find(x=>x.id==='settlement_transactions')?.missing).toEqual([]);
  const expected=EXPECTED_SETTLEMENT_COLUMNS.join(',')+'\nAmazon demo,0009,2026-12-01,2026-12-05,INR,100.10\nFlipkart demo,0009,2026-12-01,2026-12-05,INR,55.05';
  const bank=BANK_PAYOUT_COLUMNS.join(',')+'\nAmazon demo,B1,P1,2026-12-06,INR,95.00\nFlipkart demo,B1,P1,2026-12-06,INR,55.05';
  const result=reconcileSettlements(expected,mapped,'2026-12-31',bank);
  expect(result.orders.find(x=>x.channel==='Amazon demo'&&x.order==='0009')).toMatchObject({settled:10010,expected:10010,status:'Matched'});
  expect(result.orders.find(x=>x.channel==='Flipkart demo'&&x.order==='0009')).toMatchObject({settled:5505,status:'Matched'});
  expect(result.payouts.find(x=>x.channel==='Amazon demo')).toMatchObject({settlement:9500,bank:9500,difference:0,status:'Matched'});
  expect(result.currencies[0].unallocated).toBe(-510);
  expect(calculateConnected({expected_settlement:expected,settlement_transactions:mapped,bank_payout:bank},'2026-12-01','2026-12-31').reports[0].id).toBe('settlement-reconciliation');
  for(const bad of [mapped.replace('"-20.25"','""'),mapped.replace('"-20.25"','"-20.251"'),mapped.replace('"0002"','"0001"'),mapped.replace('"P1"','""')])expect(()=>reconcileSettlements(expected,bad,'2026-12-31')).toThrow();
 });
 it('prepares generic accounting detail using an explicit source snapshot and native currency; rejects missing and negative balances',()=>{
  const raw='doc,party,issued,due,balance,currency\n0001,Vendor ref,01/12/2026,15/12/2026,10.25,USD\n0002,Vendor ref,02/12/2026,16/12/2026,0.01,INR';
  const options:AccountingOpenOptions={kind:'receivable',asOf:'2026-12-31',format:'dmy',documentId:'doc',counterparty:'party',documentDate:'issued',dueDate:'due',openAmount:'balance',currencyColumn:'currency',fixedCurrency:''};
  const prepared=prepareAccountingOpenItems(raw,options);
  expect(identifyDataset(prepared.csv).compatibility.find(x=>x.id==='open_receivable')?.missing).toEqual([]);
  expect(prepared.csv).toContain(OPEN_RECEIVABLE_COLUMNS.join(','));
  const report=openItemSnapshot(prepared.csv,options.asOf,'receivable');
  expect(report.rows.find(x=>x.id==='0001')).toMatchObject({currency:'USD',open:1025,age:16});
  expect(report.rows.find(x=>x.id==='0002')).toMatchObject({currency:'INR',open:1});
  for(const bad of [raw.replace('10.25','-10.25'),raw.replace('10.25',''),raw.replace('15/12/2026',''),raw.replace('USD','')])expect(()=>prepareAccountingOpenItems(bad,options)).toThrow();
  expect(()=>openItemSnapshot(prepared.csv,'2026-12-30','receivable')).toThrow(/snapshot/);
 });
 it('rejects inferred missing COGS and ambiguous trial balance sides',()=>{
  const header=COMMERCE_LINE_COLUMNS.join(',');
  const row='Amazon demo,Store,001,L1,SKU,2026-12-01,INR,1,100.10,0,10.05,5.05,0,0,35.01';
  expect(commerceLineProfit(header+'\n'+row,'2026-12-01','2026-12-31').profit).toBe(4999);
  expect(()=>commerceLineProfit(header+'\n'+row.replace('35.01',''),'2026-12-01','2026-12-31')).toThrow();
  const trial=TRIAL_BALANCE_COLUMNS.join(',')+'\n2026-12,Cash,Assets,DR,100.23,0\n2026-12,Capital,Equity,CR,0,100.23';
  expect(trialBalanceReview(trial).periods[0]).toMatchObject({debit:10023,credit:10023,difference:0});
  expect(()=>trialBalanceReview(trial.replace('100.23,0','100.23,1.00'))).toThrow(/one side/);
  expect(()=>trialBalanceReview(trial.replace('100.23,0','100.23,'))).toThrow();
 });
});
