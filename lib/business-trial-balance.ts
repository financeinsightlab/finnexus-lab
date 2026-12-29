import {InputError,parseCSV,parseMoney} from './business-intelligence';
export const TRIAL_BALANCE_COLUMNS=['tb_period','ledger_name','ledger_group','normal_side','closing_debit_inr','closing_credit_inr'] as const;
export function trialBalanceReview(csv:string){
 const [h,...raw]=parseCSV(csv);if(new Set(h).size!==h.length||TRIAL_BALANCE_COLUMNS.some(k=>!h.includes(k)))throw new InputError('Use the ledger-wise trial balance review template.');
 if(!raw.length)throw new InputError('Provide actual ledger closing balances.');
 const seen=new Set<string>(),rows=raw.map(row=>{
  if(row.length!==h.length)throw new InputError('Trial balance row column mismatch.');
  const r=Object.fromEntries(TRIAL_BALANCE_COLUMNS.map(c=>[c,row[h.indexOf(c)]])),period=r.tb_period,name=r.ledger_name,group=r.ledger_group||'Unclassified',side=r.normal_side;
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||!name||name.length>160||group.length>160||!['DR','CR','UNKNOWN'].includes(side))throw new InputError('Use YYYY-MM, a ledger name and explicitly declared DR/CR/UNKNOWN normal side.');
  if(/^(grand total|total|subtotal)$/i.test(name.trim()))throw new InputError('Remove summary and total rows; include one actual ledger per period.');
  const k=JSON.stringify([period,name.toLowerCase()]);if(seen.has(k))throw new InputError('Duplicate ledger in period; do not include group subtotals and ledger detail together.');seen.add(k);
  const debit=parseMoney(r.closing_debit_inr,'Closing debit'),credit=parseMoney(r.closing_credit_inr,'Closing credit');if(debit>0&&credit>0)throw new InputError('A ledger closing balance must appear on only one side. Use closing balances, not period debit/credit movements.');
  const unusual=side==='DR'&&credit>0||side==='CR'&&debit>0;
  return {period,name,group,side,debit,credit,unusual};
 });
 const groups=new Map<string,{period:string;group:string;debit:number;credit:number;count:number;unusual:number}>();
 const summaries=new Map<string,{period:string;debit:number;credit:number;count:number;unusual:number;unknown:number}>();
 for(const r of rows){const k=JSON.stringify([r.period,r.group]),g=groups.get(k)??{period:r.period,group:r.group,debit:0,credit:0,count:0,unusual:0};g.debit+=r.debit;g.credit+=r.credit;g.count++;g.unusual+=Number(r.unusual);groups.set(k,g);const s=summaries.get(r.period)??{period:r.period,debit:0,credit:0,count:0,unusual:0,unknown:0};s.debit+=r.debit;s.credit+=r.credit;s.count++;s.unusual+=Number(r.unusual);s.unknown+=Number(r.side==='UNKNOWN');summaries.set(r.period,s);}
 const periods=[...summaries.values()].sort((a,b)=>a.period.localeCompare(b.period)).map(s=>{if(!Number.isSafeInteger(s.debit)||!Number.isSafeInteger(s.credit))throw new InputError('Trial balance totals exceed precise limits.');return {...s,difference:s.debit-s.credit};});
 return {rows,groups:[...groups.values()],periods};
}
