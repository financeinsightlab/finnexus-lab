import {describe,it,expect} from 'vitest';
import {customerRetentionReport,DEMO_CUSTOMERS} from './business-planning';
import {calculateConnected} from './business-data-workbench';
describe('customer retention and acquisition economics',()=>{
 it('calculates monthly cohorts and repeat retention from distinct customers',()=>{
  const r=customerRetentionReport(DEMO_CUSTOMERS,'2026-12-29');
  const oct=r.retention.filter(x=>x.cohort==='2026-10');
  expect(oct.map(x=>[x.monthAge,x.active,x.percent,x.partial])).toEqual([[0,2,100,false],[1,1,50,false],[2,1,50,true]]);
  expect(r.acquiredWithCost).toBe(4);
  expect(r.averageReportedCAC).toBe(72500);
  expect(r.paybackObserved).toBe(4);
 });
 it('uses as-of date without treating future orders as observed',()=>{
  const r=customerRetentionReport(DEMO_CUSTOMERS,'2026-10-31');
  expect(r.customers.map(x=>x.id)).toEqual(['P01','P02']);
  expect(r.retention).toHaveLength(1);
  expect(r.customers[0].orders).toBe(1);
 });
 it('returns explicitly missing payback when acquisition cost is unknown or not recovered',()=>{
  const x='order_id,customer_id,date,net_sales,contribution,acquisition_cost\nA,AA,2026-10-01,100,10,90\nB,BB,2026-11-01,500,150,0';
  const r=customerRetentionReport(x,'2026-12-01');
  expect(r.customers.every(c=>c.paybackMonths===null)).toBe(true);
  expect(r.paybackObserved).toBe(0);
  expect(r.averageReportedCAC).toBe(9000);
 });
});

it('renders cohort percentages and acquisition currency in correct units',()=>{
 const r=calculateConnected({customers:DEMO_CUSTOMERS},'2026-12-01','2026-12-29').reports.find(x=>x.id==='customers')!;
 expect(r.details?.find(x=>x.id==='customer-retention-months')?.rows).toContainEqual(['2026-10',1,2,1,50,'Observed month']);
 expect(r.details?.find(x=>x.id==='customer-cac-payback')?.rows).toContainEqual(['Average reported CAC INR',725]);
});