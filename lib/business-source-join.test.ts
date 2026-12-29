import {describe,it,expect} from 'vitest';
import {leftJoinSources,joinSources} from './business-source-join';
import {parseCSV} from './business-intelligence';
const left='order_id,sku,amount\nA,001,100\nB,001,200\nC,999,50';
const right='sku,amount,category\n001,25,Food\n002,40,Office';
describe('non-destructive left lookup join',()=>{
 it('adds selected fields to all primary rows, preserves repeated primary and unmatched rows, avoids header collision',()=>{const r=leftJoinSources(left,right,'sku','sku',['amount','category']);expect(r).toMatchObject({rows:3,matched:2,unmatched:1,addedColumns:['lookup_amount','category']});expect(parseCSV(r.csv)).toEqual([['order_id','sku','amount','lookup_amount','category'],['A','001','100','25','Food'],['B','001','200','25','Food'],['C','999','50','','']]);expect(left).toContain('C,999,50');});
 it('rejects duplicate and blank lookup keys instead of multiplying input rows',()=>{expect(()=>leftJoinSources(left,right+'\n001,10,Other','sku','sku',['amount'])).toThrow('unique');expect(()=>leftJoinSources(left,right+'\n,10,Other','sku','sku',['amount'])).toThrow('Blank');});
 it('never guesses case, numeric IDs or missing keys',()=>{const r=leftJoinSources('id\n001\nABC\nabc\n1','id,value\n001,x\nabc,y','id','id',['value']);expect(r.matched).toBe(2);expect(r.unmatched).toBe(2);});
 it('rejects invalid or colliding field selection',()=>{expect(()=>leftJoinSources(left,right,'sku','sku',['sku'])).toThrow();expect(()=>leftJoinSources('sku,amount,lookup_amount\n001,1,2',right,'sku','sku',['amount'])).toThrow('collide');});
});

describe('composite and filtered local joins',()=>{
 const a='id,sku,channel\nA,001,Web\nB,001,Store\nC,999,Web',b='sku,channel,cost\n001,Web,10\n001,Store,20';
 it('matches exact composite keys, preserving primary source',()=>{const r=joinSources(a,b,['sku','channel'],['sku','channel'],['cost']);expect(r).toMatchObject({rows:3,matched:2,unmatched:1,excluded:0});expect(parseCSV(r.csv)).toEqual([['id','sku','channel','cost'],['A','001','Web','10'],['B','001','Store','20'],['C','999','Web','']]);});
 it('supports explicit matching-only and missing-only views without deleting source rows',()=>{const inner=joinSources(a,b,['sku','channel'],['sku','channel'],['cost'],'inner'),anti=joinSources(a,b,['sku','channel'],['sku','channel'],['cost'],'left-only');expect(inner).toMatchObject({rows:2,primaryRows:3,excluded:1});expect(anti).toMatchObject({rows:1,primaryRows:3,excluded:2});expect(parseCSV(anti.csv)[1]).toEqual(['C','999','Web','']);expect(a).toContain('C,999,Web');});
 it('rejects duplicate composite keys even when primary records repeat',()=>{expect(()=>joinSources(a,b+'\n001,Web,1',['sku','channel'],['sku','channel'],['cost'])).toThrow('unique');expect(()=>joinSources(a,b,['sku','sku'],['sku','channel'],['cost'])).toThrow('unique');});
});