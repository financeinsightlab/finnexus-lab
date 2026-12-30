import {describe,it,expect} from 'vitest';
import {decodeTallyExport,monthEnd,prepareTallyClosingRows} from './business-tally-export';
import {trialBalanceReview} from './business-trial-balance';
import {TALLY_LEDGER_XML,TALLY_REPORT_XML} from '../tests/fixtures/tally-export';
const rows=[{name:'Fixture Cash',group:'Cash-in-hand',debit:125050,credit:0},{name:'Fixture Capital',group:'Capital Account',debit:0,credit:125050},{name:'Fixture Zero',group:'Current Assets',debit:0,credit:0}];
describe('Tally prepared closing balance snapshots (fictional fixtures)',()=>{
 it('preserves exact closing paise, groups, unknown normal sides and month-end cutoff',()=>{
  const report=prepareTallyClosingRows(rows,'2024-02');
  expect(report).toMatchObject({asOf:'2024-02-29',count:3,debit:125050,credit:125050,difference:0});
  expect(trialBalanceReview(report.csv).rows.map(r=>[r.name,r.group,r.side,r.debit,r.credit])).toEqual(rows.map(r=>[r.name,r.group,'UNKNOWN',r.debit,r.credit]));
 });
 it('reports a nonzero imbalance rather than making balanced entries',()=>{
  const r=prepareTallyClosingRows([{...rows[0],debit:1}], '2026-12');
  expect(r.difference).toBe(1);
 });
 it('rejects duplicate ledgers, both sides nonzero, unsafe spreadsheet names and invalid periods',()=>{
  expect(()=>prepareTallyClosingRows([rows[0],rows[0]],'2026-12')).toThrow();
  expect(()=>prepareTallyClosingRows([{...rows[0],credit:1}],'2026-12')).toThrow();
  expect(()=>prepareTallyClosingRows([{...rows[0],name:'=unsafe'}],'2026-12')).toThrow();
  expect(()=>prepareTallyClosingRows([{...rows[0],name:'Grand Total'}],'2026-12')).toThrow();
  expect(()=>prepareTallyClosingRows([{...rows[0],debit:0.5}],'2026-12')).toThrow();
  expect(()=>monthEnd('2026-13')).toThrow();
 });
 it('supports UTF-8 and native UTF-16LE/BE XML and refuses invalid or oversized bytes',()=>{
  expect(decodeTallyExport(new TextEncoder().encode(TALLY_LEDGER_XML).buffer as ArrayBuffer)).toBe(TALLY_LEDGER_XML);
  const le=new Uint8Array(2+TALLY_REPORT_XML.length*2);le.set([255,254]);const be=new Uint8Array(le.length);be.set([254,255]);
  for(let i=0;i<TALLY_REPORT_XML.length;i++){le[2+i*2]=TALLY_REPORT_XML.charCodeAt(i);be[3+i*2]=TALLY_REPORT_XML.charCodeAt(i);}
  expect(decodeTallyExport(le.buffer)).toBe(TALLY_REPORT_XML);
  expect(decodeTallyExport(be.buffer)).toBe(TALLY_REPORT_XML);
  expect(()=>decodeTallyExport(new Uint8Array([0xff]).buffer)).toThrow();
  expect(()=>decodeTallyExport(new ArrayBuffer(2_000_001))).toThrow();
 });
});
