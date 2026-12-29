import {describe,it,expect} from 'vitest';
import {reconcileSettlements,EXPECTED_SETTLEMENT_COLUMNS,SETTLEMENT_TRANSACTION_COLUMNS,BANK_PAYOUT_COLUMNS} from '@/lib/business-settlement-reconciliation';
import {snapshotInput} from '@/lib/business-report-history';
import {calculateConnected} from '@/lib/business-data-workbench';
const expected=EXPECTED_SETTLEMENT_COLUMNS.join(',')+'\nStore,A,2026-12-01,2026-12-05,INR,100\nStore,B,2026-12-02,2026-12-30,INR,60\nStore,A,2026-12-01,2026-12-05,USD,25';
const settled=SETTLEMENT_TRANSACTION_COLUMNS.join(',')+'\nStore,L1,A,P1,2026-12-03,INR,40\nStore,L2,A,P1,2026-12-04,INR,30\nStore,L3,A,P1,2026-12-05,INR,-10\nStore,L4,A,P2,2026-12-04,USD,25\nStore,L5,,P1,2026-12-05,INR,-5\nStore,L6,A,P3,2027-01-01,INR,40';
const bank=BANK_PAYOUT_COLUMNS.join(',')+'\nStore,B1,P1,2026-12-06,INR,30\nStore,B2,P1,2026-12-07,INR,25\nStore,B3,P2,2026-12-07,USD,24\nStore,B4,P4,2026-12-07,INR,12';
describe('Three-way settlement reconciliation',()=>{
 it('sums exact partial payments, signed adjustments, separate currencies and independent bank transfers',()=>{
  const r=reconcileSettlements(expected,settled,'2026-12-29',bank);
  expect(r.orders.find(x=>x.order==='A'&&x.currency==='INR')).toMatchObject({expected:10000,settled:6000,difference:4000,lines:3,status:'Overdue, partial settlement'});
  expect(r.orders.find(x=>x.order==='B')?.status).toBe('Not yet overdue');expect(r.orders.find(x=>x.order==='A'&&x.currency==='USD')?.status).toBe('Matched');
  expect(r.currencies.find(x=>x.currency==='INR')).toMatchObject({expected:16000,matchedSettlements:6000,unallocated:-500,openDifference:10000,overdueDifference:4000,exceptions:2});
  expect(r.payouts.find(x=>x.payout==='P1')).toMatchObject({settlement:5500,bank:5500,bankLines:2,status:'Matched'});
  expect(r.payouts.find(x=>x.payout==='P2')).toMatchObject({difference:100,status:'Amount difference'});
  expect(r.payouts.find(x=>x.payout==='P4')?.status).toBe('Bank payout without source settlement');
  expect(r.excludedAfterAsOf).toBe(1);
 });
 it('does not infer bank transactions when bank file omitted',()=>{const r=reconcileSettlements(expected,settled,'2026-12-29');expect(r.bankSupplied).toBe(false);expect(r.payouts).toEqual([]);});
 it('rejects duplicate line identifiers',()=>{expect(()=>reconcileSettlements(expected,settled+'\nStore,L1,A,P1,2026-12-03,INR,40','2026-12-29')).toThrow('Duplicate');});
 it('does not match case or guess missing IDs',()=>{const r=reconcileSettlements(expected,SETTLEMENT_TRANSACTION_COLUMNS.join(',')+'\nStore,L1,a,P1,2026-12-03,INR,100','2026-12-29');expect(r.orders.find(x=>x.order==='a')?.status).toBe('No matching expectation');});
 it('appears as a real connected report with source evidence',()=>{const r=calculateConnected({expected_settlement:expected,settlement_transactions:settled,bank_payout:bank},'2026-12-01','2026-12-29');expect(r.errors).toEqual([]);expect(r.reports[0]?.id).toBe('settlement-reconciliation');expect(r.reports[0]?.details?.map(x=>x.id)).toContain('bank-source-lines');expect(snapshotInput.safeParse({label:'Settlement review',periodStart:'2026-12-01',snapshotDate:'2026-12-29',reports:r.reports.map(x=>({id:x.id,title:x.title,metrics:x.metrics}))}).success).toBe(true);});
});
