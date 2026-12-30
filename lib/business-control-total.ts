import {parseCSV,InputError} from './business-intelligence';

function monthIndex(month:string){
 const m=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
 if(!m||Number(m[1])<1900||Number(m[1])>2200)throw new InputError('Choose months between 1900 and 2200.');
 return Number(m[1])*12+Number(m[2])-1;
}
function monthLabel(i:number){return String(Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0');}
function minor(value:string):bigint|null{
 const m=/^(-?)(\d{1,15})(?:\.(\d{1,2}))?$/.exec(value.trim());
 if(!m)return null;
 return (BigInt(m[2])*BigInt(100)+BigInt((m[3]??'').padEnd(2,'0')||'0'))*(m[1]?BigInt(-1):BigInt(1));
}
function decimal(n:bigint){const sign=n<BigInt(0)?'-':'';const a=n<BigInt(0)?-n:n;return sign+String(a/BigInt(100))+'.'+String(a%BigInt(100)).padStart(2,'0');}
function dateMonth(value:string):string|null{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const d=new Date(value+'T00:00:00Z');
 return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===value?value.slice(0,7):null;
}
export function reviewControlTotal(csv:string,dateColumn:string,amountColumn:string,from:string,to:string,expectedCount:string,expectedAmount:string){
 const start=monthIndex(from),end=monthIndex(to);
 if(end<start||end-start>=120)throw new InputError('Choose a range of 1 to 120 months.');
 if(!/^\d{1,9}$/.test(expectedCount.trim()))throw new InputError('Enter the independent expected record count.');
 const target=minor(expectedAmount);if(target===null)throw new InputError('Enter an independent total in one currency, with at most two decimals.');
 const [header,...rows]=parseCSV(csv),di=header.indexOf(dateColumn),ai=header.indexOf(amountColumn);
 if(di<0||ai<0||di===ai||new Set(header).size!==header.length||rows.some(r=>r.length!==header.length))throw new InputError('Select distinct date and amount columns from a valid source.');
 const periods=new Map<string,number>();
 for(let i=start;i<=end;i++)periods.set(monthLabel(i),0);
 let invalidDates=0,invalidAmounts=0,outside=0,count=0,total=BigInt(0);
 for(const row of rows){
  const month=dateMonth(row[di]);if(!month){invalidDates++;continue}
  if(!periods.has(month)){outside++;continue}
  count++;periods.set(month,periods.get(month)!+1);
  const amount=minor(row[ai]);if(amount===null){invalidAmounts++;continue}
  total+=amount;
 }
 const missingMonths=[...periods].filter(([,n])=>n===0).map(([m])=>m);
 const comparable=invalidDates===0&&invalidAmounts===0;
 const countDifference=count-Number(expectedCount.trim());
 return {count,outside,invalidDates,invalidAmounts,missingMonths,observedTotal:decimal(total),expectedTotal:decimal(target),countDifference,amountDifference:comparable?decimal(total-target):null,matched:comparable&&countDifference===0&&total===target,comparable};
}