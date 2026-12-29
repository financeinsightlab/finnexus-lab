import {InputError,parseCSV} from './business-intelligence';
export const EXPECTED_SETTLEMENT_COLUMNS=['channel','order_id','order_date','due_date','currency','expected_amount'] as const;
export const SETTLEMENT_TRANSACTION_COLUMNS=['channel','settlement_line_id','order_id','payout_id','settlement_date','currency','settlement_amount'] as const;
export const BANK_PAYOUT_COLUMNS=['channel','bank_transaction_id','payout_id','bank_date','currency','bank_amount'] as const;
const key=(...parts:string[])=>JSON.stringify(parts);
function validateDate(s:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw new InputError('Use exact YYYY-MM-DD for source dates.');return s;}
function ref(s:string,label:string,optional=false){if((!optional&&!s)||s.length>160)throw new InputError(label+' must be at most 160 characters and present when required.');return s;}
function currency(s:string){if(!/^[A-Z]{3}$/.test(s))throw new InputError('Use a 3-letter uppercase source currency code.');return s;}
function amount(s:string){const m=/^(-?)(\d{1,9})(?:\.(\d{1,2}))?$/.exec(s);if(!m)throw new InputError('Use exact signed source currency amounts, without symbols, up to two decimal places.');return (Number(m[2])*100+Number((m[3]??'').padEnd(2,'0')))*(m[1]?-1:1);}
function records(csv:string,cols:readonly string[]){const [h,...rows]=parseCSV(csv);if(!h||new Set(h).size!==h.length||cols.some(c=>!h.includes(c)))throw new InputError('Missing or duplicate source headers. Use the blank template.');return rows.map(row=>{if(row.length!==h.length)throw new InputError('Column count mismatch.');return Object.fromEntries(cols.map(c=>[c,row[h.indexOf(c)].trim()]));});}
function unique(set:Set<string>,k:string){if(set.has(k))throw new InputError('Duplicate source identifier. Deduplicate the export and retry.');set.add(k);}
type Expected={channel:string;order:string;date:string;due:string;currency:string;amount:number};
type Settlement={channel:string;line:string;order:string;payout:string;date:string;currency:string;amount:number};
type Bank={channel:string;transaction:string;payout:string;date:string;currency:string;amount:number};
type OrderMatch={channel:string;order:string;currency:string;due:string|null;expected:number|null;settled:number;lines:number;difference:number|null;status:string};
type PayoutMatch={channel:string;payout:string;currency:string;settlement:number;bank:number;settlementLines:number;bankLines:number;difference:number;status:string};
export function reconcileSettlements(expectedCSV:string,settlementCSV:string,asOf:string,bankCSV?:string){
 validateDate(asOf);
 const expectedKeys=new Set<string>(),settlementKeys=new Set<string>(),bankKeys=new Set<string>();
 const expected:Expected[]=records(expectedCSV,EXPECTED_SETTLEMENT_COLUMNS).map(r=>{
  const x={channel:ref(r.channel,'Channel'),order:ref(r.order_id,'Order ID'),date:validateDate(r.order_date),due:validateDate(r.due_date),currency:currency(r.currency),amount:amount(r.expected_amount)};if(x.due<x.date)throw new InputError('Settlement due date cannot precede order date.');unique(expectedKeys,key(x.channel,x.order,x.currency));return x;
 });
 const settlements:Settlement[]=records(settlementCSV,SETTLEMENT_TRANSACTION_COLUMNS).map(r=>{
  const x={channel:ref(r.channel,'Channel'),line:ref(r.settlement_line_id,'Settlement line ID'),order:ref(r.order_id,'Order ID',true),payout:ref(r.payout_id,'Payout ID'),date:validateDate(r.settlement_date),currency:currency(r.currency),amount:amount(r.settlement_amount)};unique(settlementKeys,key(x.channel,x.line));return x;
 });
 const banks:Bank[]=bankCSV===undefined?[]:records(bankCSV,BANK_PAYOUT_COLUMNS).map(r=>{
  const x={channel:ref(r.channel,'Channel'),transaction:ref(r.bank_transaction_id,'Bank transaction ID'),payout:ref(r.payout_id,'Payout ID'),date:validateDate(r.bank_date),currency:currency(r.currency),amount:amount(r.bank_amount)};unique(bankKeys,key(x.channel,x.transaction));return x;
 });
 const asOfExpected=expected.filter(x=>x.date<=asOf),asOfSettlement=settlements.filter(x=>x.date<=asOf),asOfBank=banks.filter(x=>x.date<=asOf);
 if(!asOfExpected.length&&!asOfSettlement.length&&!asOfBank.length)throw new InputError('No source transactions through selected as-of date.');
 const orders=new Map<string,OrderMatch>();
 for(const x of asOfExpected)orders.set(key(x.channel,x.order,x.currency),{channel:x.channel,order:x.order,currency:x.currency,due:x.due,expected:x.amount,settled:0,lines:0,difference:null,status:''});
 for(const x of asOfSettlement){
  const k=x.order?key(x.channel,x.order,x.currency):key(x.channel,'',x.line,x.currency);const g=orders.get(k)??{channel:x.channel,order:x.order||'(Unallocated line '+x.line+')',currency:x.currency,due:null,expected:null,settled:0,lines:0,difference:null,status:''};g.settled+=x.amount;g.lines++;orders.set(k,g);
 }
 for(const g of orders.values()){
  if(g.expected===null){g.status='No matching expectation';continue;}g.difference=g.expected-g.settled;
  if(g.difference===0)g.status='Matched';
  else if(g.due!==null&&g.due>=asOf)g.status='Not yet overdue';
  else if(!g.lines)g.status='Overdue, no settlement';
  else if(Math.sign(g.settled)===Math.sign(g.expected)&&Math.abs(g.settled)<Math.abs(g.expected))g.status='Overdue, partial settlement';
  else g.status='Overdue, amount difference';
 }
 const payoutMap=new Map<string,PayoutMatch>();
 const group=(channel:string,payout:string,cur:string)=>{const k=key(channel,payout,cur);const g=payoutMap.get(k)??{channel,payout,currency:cur,settlement:0,bank:0,settlementLines:0,bankLines:0,difference:0,status:''};payoutMap.set(k,g);return g;};
 for(const x of asOfSettlement){const g=group(x.channel,x.payout,x.currency);g.settlement+=x.amount;g.settlementLines++;}
 for(const x of asOfBank){const g=group(x.channel,x.payout,x.currency);g.bank+=x.amount;g.bankLines++;}
 for(const g of payoutMap.values()){g.difference=g.settlement-g.bank;g.status=!g.settlementLines?'Bank payout without source settlement':!g.bankLines?'Settlement without bank transaction':g.difference===0?'Matched':'Amount difference';}
 const orderRows=[...orders.values()].sort((a,b)=>a.currency.localeCompare(b.currency)||a.channel.localeCompare(b.channel)||a.order.localeCompare(b.order));
 const payoutRows=bankCSV===undefined?[]:[...payoutMap.values()].sort((a,b)=>a.currency.localeCompare(b.currency)||a.channel.localeCompare(b.channel)||a.payout.localeCompare(b.payout));
 const totals=new Map<string,{currency:string;expected:number;matchedSettlements:number;unallocated:number;openDifference:number;overdueDifference:number;orders:number;exceptions:number}>();
 for(const x of orderRows){const g=totals.get(x.currency)??{currency:x.currency,expected:0,matchedSettlements:0,unallocated:0,openDifference:0,overdueDifference:0,orders:0,exceptions:0};if(x.expected===null)g.unallocated+=x.settled;else{g.expected+=x.expected;g.matchedSettlements+=x.settled;g.openDifference+=x.difference??0;if(x.status.startsWith('Overdue'))g.overdueDifference+=x.difference??0;g.orders++;}if(x.status!=='Matched'&&x.status!=='Not yet overdue')g.exceptions++;totals.set(x.currency,g);}
 return {orders:orderRows,payouts:payoutRows,currencies:[...totals.values()],bankSupplied:bankCSV!==undefined,settlements:asOfSettlement,banks:asOfBank,excludedAfterAsOf:expected.length+settlements.length+banks.length-asOfExpected.length-asOfSettlement.length-asOfBank.length};
}
