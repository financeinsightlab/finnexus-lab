import { describe,it,expect } from 'vitest';
import { identifyDataset,calculateConnected,mappedStatement } from '@/lib/business-data-workbench';
import { DEMO_INVOICES,DEMO_EXPENSES,DEMO_ECOM } from '@/lib/business-intelligence';
import { DEMO_BUDGET } from '@/lib/business-planning';
describe('connected business source library',()=>{
 it('identifies header-compatible schemas without inventing missing fields',()=>{const result=identifyDataset(DEMO_ECOM);expect(result.compatibility.find(x=>x.id==='orders')?.missing).toEqual([]);expect(result.compatibility.find(x=>x.id==='customers')?.missing).toContain('customer_id');});
 it('calculates independent compatible reports and isolates an invalid one',()=>{const result=calculateConnected({invoice:DEMO_INVOICES,expense:DEMO_EXPENSES,orders:DEMO_ECOM,budget:DEMO_BUDGET},'2026-12-01','2026-12-29');expect(result.reports.map(x=>x.id)).toEqual(['cash','orders','budget']);expect(result.errors).toEqual([]);expect(calculateConnected({orders:'bad',budget:DEMO_BUDGET},'2026-12-01','2026-12-29').reports.map(x=>x.id)).toEqual(['budget']);});
 it('does not calculate absent statement inputs',()=>{const r=mappedStatement('period,account,section,amount\n2026-12,Sales,revenue,1000\n2026-12,Cost,cogs,400')[0];expect(r.gross).toBe(60000);expect(r.operating).toBeNull();expect(r.net).toBeNull();expect(r.balance).toBeNull();});
 it('validates an explicit mapped balance sheet',()=>{const r=mappedStatement('period,account,section,amount\n2026-12,Assets,assets,1000\n2026-12,Payable,liabilities,400\n2026-12,Equity,equity,600')[0];expect(r.balance).toBe(0);expect(r.gross).toBeNull();});
});
