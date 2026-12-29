import {describe,it,expect} from 'vitest';
import {addCalculatedField} from './business-source-calculation';
import {parseCSV} from './business-intelligence';
const csv='order_id,revenue,cost\nA,100.25,20.25\nB,200,0\nC,,15\nD,=1+1,5';
describe('local derived calculated field',()=>{
 it('subtracts explicit values with decimal precision while preserving source rows',()=>{const r=addCalculatedField(csv,'revenue','cost','subtract','Contribution');expect(r).toMatchObject({rows:4,calculated:2,invalid:2,zero:0,column:'contribution'});expect(parseCSV(r.csv).slice(1).map(x=>x.at(-1))).toEqual(['80','200','','']);});
 it('flags zero denominators instead of inventing a number',()=>{const r=addCalculatedField(csv,'revenue','cost','divide','ratio');expect(r.zero).toBe(1);expect(r.invalid).toBe(2);expect(parseCSV(r.csv)[2].at(-1)).toBe('');});
 it('rejects collisions, unknown fields, names and arbitrary operations',()=>{expect(()=>addCalculatedField(csv,'revenue','cost','add','cost')).toThrow();expect(()=>addCalculatedField(csv,'unknown','cost','subtract','profit')).toThrow();expect(()=>addCalculatedField(csv,'revenue','cost','add','a=1')).toThrow();});
});
