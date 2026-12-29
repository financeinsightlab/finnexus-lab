import {InputError,parseCSV,parseMoney} from './business-intelligence';
export const FORECAST_HISTORY_COLUMNS=['forecast_month','actual_amount_inr'] as const;
const monthIndex=(s:string)=>{if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(s))throw new InputError('Use YYYY-MM in a consecutive monthly series.');return Number(s.slice(0,4))*12+Number(s.slice(5,7))-1;};
const monthLabel=(n:number)=>String(Math.floor(n/12)).padStart(4,'0')+'-'+String(n%12+1).padStart(2,'0');
export function forecastDiagnostic(csv:string,asOf:string){
 const [h,...raw]=parseCSV(csv);if(new Set(h).size!==h.length||FORECAST_HISTORY_COLUMNS.some(k=>!h.includes(k)))throw new InputError('Use the forecast history template.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!Number.isFinite(Date.parse(asOf))||new Date(asOf).toISOString().slice(0,10)!==asOf)throw new InputError('Use valid snapshot date.');
 const asMonth=monthIndex(asOf.slice(0,7)),lastComplete=asOf===new Date(Date.UTC(Number(asOf.slice(0,4)),Number(asOf.slice(5,7)),0)).toISOString().slice(0,10)?asMonth:asMonth-1;
 const rows=raw.map(row=>{if(row.length!==h.length)throw new InputError('Forecast history row count mismatch.');const month=row[h.indexOf('forecast_month')];return {month,id:monthIndex(month),actual:parseMoney(row[h.indexOf('actual_amount_inr')],'Actual amount',true)};}).sort((a,b)=>a.id-b.id);
 if(rows.length<8||rows.length>60||rows.some((r,i)=>r.id!==rows[0].id+i))throw new InputError('Supply 8–60 unique consecutive monthly actuals.');
 if(rows.at(-1)!.id!==lastComplete)throw new InputError('The supplied history must end at the last fully completed month for the selected snapshot. Do not use partial/future months.');
 const holdout=Math.min(6,Math.max(3,Math.floor(rows.length/4))),start=rows.length-holdout;
 type Method='Last observed'|'Trailing 3-month average';
 const methods:Method[]=['Last observed','Trailing 3-month average'];
 const prediction=(i:number,method:Method)=>method==='Last observed'?rows[i-1].actual:Math.round((rows[i-1].actual+rows[i-2].actual+rows[i-3].actual)/3);
 const results=methods.map(method=>{
  const evidence=rows.slice(start).map((r,j)=>{const forecast=prediction(start+j,method),error=r.actual-forecast;return {month:r.month,actual:r.actual,forecast,error,absolute:Math.abs(error)};});
  const mae=evidence.reduce((s,x)=>s+x.absolute,0)/evidence.length,rmse=Math.sqrt(evidence.reduce((s,x)=>s+x.error*x.error,0)/evidence.length);
  const nonzero=evidence.filter(x=>x.actual!==0),mape=nonzero.length?nonzero.reduce((s,x)=>s+Math.abs(x.error/x.actual),0)/nonzero.length*100:null;
  const next=prediction(rows.length,method);return {method,mae,rmse,mape,mapeCount:nonzero.length,evidence,next};
 });
 const best=[...results].sort((a,b)=>a.mae-b.mae||a.method.localeCompare(b.method))[0];
 return {methods:results,holdout,observations:rows.length,nextMonth:monthLabel(rows.at(-1)!.id+1),best};
}
