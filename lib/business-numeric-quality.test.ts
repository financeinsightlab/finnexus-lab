import {describe,it,expect} from 'vitest';import {numericOutlierReview} from './business-numeric-quality';
const source='id,amount\n'+[10,11,12,13,14,15,16,17,1000].map((v,i)=>'R'+i+','+v).join('\n');
describe('explicit numeric outlier review',()=>{
 it('flags the supplied high value using Tukey IQR fences with source record evidence',()=>{const r=numericOutlierReview(source,'amount');expect(r.fences).toEqual({lower:6,upper:22,q1:12,q3:16});expect(r.totalFlags).toBe(1);expect(r.flags).toEqual([{record:9,value:1000}]);expect(source).toContain('R8,1000');});
 it('does not invent flags for short, mixed-format or zero-IQR sources',()=>{expect(numericOutlierReview('x\n1\n2','x').status).toContain('eight');expect(numericOutlierReview(source.replace('1000','INR 1000'),'amount').status).toContain('mixed');expect(numericOutlierReview('x\n'+Array(9).fill('1').join('\n'),'x').status).toContain('zero interquartile');});
 it('rejects duplicate columns and records blank coverage',()=>{expect(()=>numericOutlierReview('x,x\n1,2','x')).toThrow('unique');expect(numericOutlierReview(source+'\nR9,','amount').blanks).toBe(1);});
});