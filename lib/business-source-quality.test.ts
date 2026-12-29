import {describe,it,expect} from 'vitest';
import {inspectSourceQuality} from './business-source-quality';
const src={name:'Fixture expense',csv:'expense_id,date,category,amount\nE1,2026-12-01,Rent,10\nE1,2026-12-01,Rent,10\nE2,2026-12-02,,15',source:{kind:'zoho-books' as const,importedAt:'2026-12-29T00:00:00Z',snapshotAsOf:'2026-12-26'}};
describe('source quality review',()=>{
 it('counts normalized duplicate rows, blank required cells and date mismatch without exposing row values',()=>{const [r]=inspectSourceQuality([src],{expense:0},'2026-12-29');expect(r).toMatchObject({rows:3,duplicateRows:1,blankRequiredCells:1,blankRequiredRows:1,missingColumns:[],dateMismatch:true});expect(JSON.stringify(r)).not.toContain('Rent');expect(JSON.stringify(r)).not.toContain('E1');});
 it('reports missing mapped fields and invalid shape',()=>{expect(inspectSourceQuality([{name:'x',csv:'expense_id,date\nA,2026-12-01'}],{expense:0},'2026-12-29')[0].missingColumns).toEqual(['category','amount']);expect(inspectSourceQuality([{name:'x',csv:'id,a\n1'}],{},'2026-12-29')[0].error).toContain('column count');});
 it('does not infer freshness from an import timestamp or delete duplicates',()=>{const original=src.csv;const [r]=inspectSourceQuality([{...src,source:undefined}],{},'2026-12-29');expect(r.dateMismatch).toBe(false);expect(r.snapshot).toBeNull();expect(r.duplicateRows).toBe(1);expect(src.csv).toBe(original);});
});
