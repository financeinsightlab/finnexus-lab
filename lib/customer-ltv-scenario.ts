import {InputError} from './business-intelligence';
export type CustomerLtvInputs={monthlyContribution:string;monthlyRetentionPct:string;acquisitionCost:string;horizonMonths:string;annualDiscountPct:string};
function decimal(raw:string,name:string,min:number,max:number){
 if(!/^-?\d{1,12}(?:\.\d{1,4})?$/.test(raw.trim()))throw new InputError(name+': enter a valid number');
 const n=Number(raw);if(!Number.isFinite(n)||n<min||n>max)throw new InputError(name+': outside supported range');
 return n;
}
/** Cohort survival scenario; not a statistically fitted prediction and not personal financial advice.
 * Month 1 is the first active month at time zero; later activity follows retention^age.
 */
export function customerLtvScenario(input:CustomerLtvInputs){
 const contribution=decimal(input.monthlyContribution,'Monthly contribution',-1e8,1e8);
 const retention=decimal(input.monthlyRetentionPct,'Monthly retention',0,100)/100;
 const cac=decimal(input.acquisitionCost,'Acquisition cost',0,1e8);
 const horizon=decimal(input.horizonMonths,'Horizon',1,36);
 if(!Number.isInteger(horizon))throw new InputError('Horizon must be a whole number of months.');
 const annual=decimal(input.annualDiscountPct,'Annual discount',0,100)/100;
 const monthlyDiscount=Math.pow(1+annual,1/12)-1;
 let cumulative=0,discounted=0,payback:number|null=null;
 const rows=Array.from({length:horizon},(_,i)=>{
  const survival=Math.pow(retention,i),expected=contribution*survival,pv=expected/Math.pow(1+monthlyDiscount,i);
  cumulative+=expected;discounted+=pv;
  if(payback===null&&cumulative>=cac)payback=i+1;
  return {month:i+1,survivalPct:100*survival,expectedContribution:expected,discountedContribution:pv,cumulativeNet:cumulative-cac};
 });
 return {rows,contributionLtv:cumulative,discountedLtv:discounted,netAfterCac:cumulative-cac,discountedNetAfterCac:discounted-cac,ltvCac:cac>0?discounted/cac:null,paybackMonth:cac>0?payback:null};
}
