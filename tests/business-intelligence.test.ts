import { describe, it, expect } from 'vitest';
import {parseCSV,parseMoney,readInvoices,readExpenses,analyzeCash,readForecast,analyzeEcommerce,csvCell,toCSV,DEMO_INVOICES,DEMO_EXPENSES,DEMO_FORECAST,DEMO_ECOM} from '@/lib/business-intelligence';

describe('Business intelligence deterministic reporting',()=>{
  it('parses BOM, CRLF, commas, escaped quotes and embedded newlines',()=>{
    expect(parseCSV('\uFEFFa,b\r\n"Acme, Inc.","One ""quote""\nLine"\r\n')).toEqual([['a','b'],['Acme, Inc.','One "quote"\nLine']]);
  });
  it('rejects malformed CSV, invalid currency and missing headings',()=>{
    expect(()=>parseCSV('a,b\n"bad,x')).toThrow();
    expect(()=>parseMoney('1.009')).toThrow();
    expect(()=>parseMoney('-1')).toThrow();
    expect(parseMoney('0.01')).toBe(1);
    expect(()=>readInvoices('customer,amount\nA,100')).toThrow('missing fields');
  });
  it('checks invoice dates, amounts, duplicate IDs and overpayments',()=>{
    expect(()=>readInvoices(DEMO_INVOICES+'\nKA-001,Other,A,2026-12-01,2026-12-15,1,0,0')).toThrow('duplicate');
    expect(()=>readInvoices(DEMO_INVOICES.replace('2026-12-02','2026-02-30'))).toThrow('valid');
    expect(()=>readInvoices(DEMO_INVOICES.replace('85000,40000,34000','85000,90000,34000'))).toThrow('paid exceeds');
    expect(()=>readInvoices(DEMO_INVOICES.replace('2026-12-16','2026-12-01'))).toThrow('due date');
  });
  it('reconciles income, direct cost, overhead, overdue and aging to paise',()=>{
    const r=analyzeCash(readInvoices(DEMO_INVOICES),readExpenses(DEMO_EXPENSES),'2026-12-01','2026-12-29');
    expect(r.revenue).toBe(21000000);
    expect(r.directCost).toBe(9200000);
    expect(r.overhead).toBe(2650000);
    expect(r.operatingResult).toBe(9150000);
    expect(r.outstanding).toBe(15300000);
    expect(r.overdue).toBe(10500000);
    expect(Object.values(r.aging).reduce((a,b)=>a+b,0)).toBe(r.outstanding);
    expect(r.lossProjects.map(x=>x.id)).toEqual(['KA-005']);
    expect(r.receivables[0].id).toBe('KA-001');
  });
  it('rejects future transactions and reversed dates',()=>{
    expect(()=>analyzeCash(readInvoices(DEMO_INVOICES),[],'2026-12-01','2026-12-10')).toThrow('after');
    expect(()=>analyzeCash([],[],'2027-01-01','2026-12-29')).toThrow('Period start');
  });
  it('treats a due-today invoice as not overdue',()=>{
    const r=analyzeCash(readInvoices('invoice_id,customer,project,invoice_date,due_date,amount,paid_to_date,direct_cost\nX,A,P,2026-12-01,2026-12-29,100,0,30'),[],'2026-12-01','2026-12-29');
    expect(r.aging['Not due']).toBe(10000);expect(r.overdue).toBe(0);
  });
  it('rolls forward cash without assuming outstanding invoices are receipts',()=>{
    const rows=readForecast(DEMO_FORECAST,'50000');
    expect(rows).toHaveLength(13);expect(rows[0].close).toBe(5700000);expect(rows[1].open).toBe(rows[0].close);expect(rows[1].close).toBe(6200000);
    expect(()=>readForecast(DEMO_FORECAST.replace('\n2,','\n1,'),'50000')).toThrow('missing or duplicate');
  });
  it('calculates order contribution, settlements and loss exceptions',()=>{
    const r=analyzeEcommerce(DEMO_ECOM,'2026-12-01','2026-12-29');
    expect(r.totals.gross).toBe(4970000);
    expect(r.totals.discount).toBe(210000);
    expect(r.totals.refund).toBe(1050000);
    expect(r.totals.net).toBe(3710000);
    expect(r.totals.profit).toBe(r.totals.net-r.totals.fees-r.totals.shipping-r.totals.ads-r.totals.cogs);
    expect(r.totals.difference).toBe(180000);
    expect(r.exceptions.some(x=>x.id==='E-004'&&x.profit<0)).toBe(true);
    expect(()=>analyzeEcommerce(DEMO_ECOM.replace('11000,1000,8000','11000,4000,8000'),'2026-12-01','2026-12-29')).toThrow('exceed');
  });
  it('neutralizes spreadsheet formula injection without modifying numeric negatives',()=>{
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell(-3)).toBe('"-3"');
    expect(toCSV([['A,B','X'],[1,2]])).toBe('"A,B","X"\r\n"1","2"');
  });
});
