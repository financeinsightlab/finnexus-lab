import {describe,it,expect} from 'vitest';
import {leftJoinSources} from './business-source-join';
import {parseCSV} from './business-intelligence';
const left='order_id,sku,amount\nA,001,100\nB,001,200\nC,999,50';
const right='sku,amount,category\n001,25,Food\n002,40,Office';
describe('non-destructive left lookup join',()=>{
 it('adds selected fields to all primary rows, preserves repeated primary and unmatched rows, avoids header collision',()=>{const r=leftJoinSources(left,right,'sku','sku',['amount','category']);expect(r).toMatchObject({rows:3,matched:2,unmatched:1,addedColumns:['lookup_amount','category']});expect(parseCSV(r.csv)).toEqual([['order_id','sku','amount','lookup_amount','category'],['A','001','100','25','Food'],['B','001','200','25','Food'],['C','999','50','','']]);expect(left).toContain('C,999,50');});
 it('rejects duplicate and blank lookup keys instead of multiplying input rows',()=>{expect(()=>leftJoinSources(left,right+'\n001,10,Other','sku','sku',['amount'])).toThrow('unique');expect(()=>leftJoinSources(left,right+'\n,10,Other','sku','sku',['amount'])).toThrow('Blank');});
 it('never guesses case, numeric IDs or missing keys',()=>{const r=leftJoinSources('id\n001\nABC\nabc\n1','id,value\n001,x\nabc,y','id','id',['value']);expect(r.matched).toBe(2);expect(r.unmatched).toBe(2);});
 it('rejects invalid or colliding field selection',()=>{expect(()=>leftJoinSources(left,right,'sku','sku',['sku'])).toThrow();expect(()=>leftJoinSources('sku,amount,lookup_amount\n001,1,2',right,'sku','sku',['amount'])).toThrow('collide');});
});
