import {describe,it,expect} from 'vitest';
import {reviewControlTotal} from './business-control-total';
const run=(csv:string,count='3',amount='0.30')=>reviewControlTotal(csv,'date','amount','2026-01','2026-03',count,amount);
describe('independent period and control total check',()=>{
 it('compares exact cents and detects missing months even when amounts match',()=>{
  expect(run('date,amount\n2026-01-01,0.10\n2026-03-01,0.20\n2026-03-02,0.00')).toMatchObject({matched:true,missingMonths:['2026-02'],observedTotal:'0.30',amountDifference:'0.00',countDifference:0});
 });
 it('detects count and amount mismatch including signed amounts, excluding out of scope',()=>{
  expect(run('date,amount\n2026-01-01,10.00\n2026-03-01,-1.00\n2026-04-01,999.00','3','10.00')).toMatchObject({matched:false,outside:1,count:2,countDifference:-1,amountDifference:'-1.00'});
 });
 it('refuses to certify invalid or blank dates and values',()=>{
  expect(run('date,amount\n2026-02-30,0.10\n2026-03-01,\n2026-03-02,abc')).toMatchObject({matched:false,comparable:false,invalidDates:1,invalidAmounts:2,amountDifference:null});
 });
 it('validates limits, unique columns and independent totals',()=>{
  expect(()=>reviewControlTotal('date,amount\n2026-01-01,1','date','amount','2020-01','2030-01','1','1')).toThrow();
  expect(()=>run('date,amount,amount\n2026-01-01,1,1')).toThrow();
  expect(()=>run('date,amount\n2026-01-01,1','','1')).toThrow();
  expect(()=>run('date,amount\n2026-01-01,1','1','1.001')).toThrow();
 });
});