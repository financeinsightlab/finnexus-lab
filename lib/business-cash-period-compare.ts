import {InputError,parseCSV,readInvoices,readExpenses} from './business-intelligence';
export const CASH_COMPARE_PERIODS=['previous_start','previous_end','current_start','current_end'] as const;
const DAY=86400000;
const day=(s:string)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw new InputError('Use valid ISO period dates.');return Date.parse(s);};
export function cashPeriodCompare(invCSV:string,expCSV:string,parameters:string,asOf:string){
 const [h,...raw]=parseCSV(parameters);if(new Set(h).size!==h.length||CASH_COMPARE_PERIODS.some(k=>!h.includes(k))||raw.length!==1||raw[0].length!==h.length)throw new InputError('Provide exactly one row of comparison periods.');
 const p=Object.fromEntries(CASH_COMPARE_PERIODS.map(k=>[k,raw[0][h.indexOf(k)]])),a=day(p.previous_start),b=day(p.previous_end),c=day(p.current_start),d=day(p.current_end),cutoff=day(asOf);
 if(a>b||c>d||b>=c||d>cutoff)throw new InputError('Comparison periods must be ordered, non-overlapping, and end by the selected snapshot.');
 const invoices=readInvoices(invCSV),expenses=readExpenses(expCSV);if([...invoices,...expenses].some(x=>day(x.date)>cutoff))throw new InputError('Source contains dates after the snapshot.');
 function period(s:string,e:string){const i=invoices.filter(x=>x.date>=s&&x.date<=e),overhead=expenses.filter(x=>x.date>=s&&x.date<=e).reduce((sum,x)=>sum+x.amount,0),revenue=i.reduce((sum,x)=>sum+x.amount,0),direct=i.reduce((sum,x)=>sum+x.cost,0),operating=revenue-direct-overhead,days=Math.round((day(e)-day(s))/DAY)+1;return {start:s,end:e,days,invoices:i.length,revenue,direct,overhead,operating,margin:revenue>0?Number((operating/revenue*100).toFixed(2)):null,dailyRevenue:Math.round(revenue/days)};}
 const previous=period(p.previous_start,p.previous_end),current=period(p.current_start,p.current_end),equalDays=previous.days===current.days;
 const customers=new Map<string,{customer:string;previousRevenue:number;currentRevenue:number;previousContribution:number;currentContribution:number}>();
 for(const x of invoices){const isPrev=x.date>=p.previous_start&&x.date<=p.previous_end,isCurr=x.date>=p.current_start&&x.date<=p.current_end;if(!isPrev&&!isCurr)continue;const k=x.customer,g=customers.get(k)??{customer:k,previousRevenue:0,currentRevenue:0,previousContribution:0,currentContribution:0};if(isPrev){g.previousRevenue+=x.amount;g.previousContribution+=x.amount-x.cost;}else{g.currentRevenue+=x.amount;g.currentContribution+=x.amount-x.cost;}customers.set(k,g);}
 return {previous,current,equalDays,revenueChange:current.revenue-previous.revenue,operatingChange:current.operating-previous.operating,revenueGrowth:equalDays&&previous.revenue>0?Number(((current.revenue/previous.revenue-1)*100).toFixed(2)):null,customers:[...customers.values()].sort((a,b)=>b.currentRevenue-a.currentRevenue)};
}
