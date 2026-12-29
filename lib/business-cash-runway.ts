import {InputError,parseMoney} from './business-intelligence';
export function cashRunwayReview(opening:number,rows:{week:number;end:string;closing:number}[],floorText:string){
 const floor=parseMoney(floorText,'Minimum cash buffer');
 if(!Number.isSafeInteger(opening)||!rows.length||rows.some(x=>!Number.isSafeInteger(x.closing)))throw new InputError('A valid cash forecast is required.');
 const firstBreach=rows.find(x=>x.closing<floor),firstNegative=rows.find(x=>x.closing<0),minimum=Math.min(opening,...rows.map(x=>x.closing)),requiredCash=Math.max(0,floor-minimum);
 return {floor,firstBufferWeek:opening<floor?0:firstBreach?.week??null,firstBufferDate:opening<floor?null:firstBreach?.end??null,firstNegativeWeek:opening<0?0:firstNegative?.week??null,firstNegativeDate:opening<0?null:firstNegative?.end??null,weeksBelowBuffer:rows.filter(x=>x.closing<floor).length,requiredCash,minimum};
}
