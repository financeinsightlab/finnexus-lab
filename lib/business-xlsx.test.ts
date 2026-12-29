import {describe,it,expect} from 'vitest';
import {validateWorksheetRow,worksheetCellPosition} from './business-xlsx';
describe('workbook coordinate validation',()=>{
 it('preserves sparse valid sheet coordinates without inventing values',()=>{expect(validateWorksheetRow(['A2','D2'],'2',1)).toEqual({row:2,columns:[0,3]});expect(validateWorksheetRow(['C5'],null,2)).toEqual({row:5,columns:[2]});expect(worksheetCellPosition('XFD1048576')).toEqual({row:1048576,col:16383});});
 it('rejects duplicate cell and misplaced or duplicate/out-of-order row references',()=>{expect(()=>validateWorksheetRow(['A2','A2'],'2',1)).toThrow('Duplicate worksheet cell');expect(()=>validateWorksheetRow(['B3'],'2',1)).toThrow('does not match');expect(()=>validateWorksheetRow(['A2'],'2',2)).toThrow('out-of-order');});
 it('rejects out-of-bounds and malformed references',()=>{for(const ref of ['A0','A1048577','XFE1','AA01','A-1'])expect(()=>worksheetCellPosition(ref)).toThrow();});
});