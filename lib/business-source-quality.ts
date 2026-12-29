import {parseCSV} from './business-intelligence';
import {SCHEMAS,type DatasetSchema,type LocalDataset} from './business-data-workbench';
export type SourceQuality={name:string;rows:number;columns:number;duplicateRows:number;blankRequiredCells:number;blankRequiredRows:number;missingColumns:string[];roleNames:string[];snapshot:string|null;dateMismatch:boolean;importedAt:string|null;error:string|null};
export function inspectSourceQuality(datasets:LocalDataset[],selected:Partial<Record<DatasetSchema,number>>,asOf:string):SourceQuality[]{
 return datasets.map((dataset,index)=>{
  const roles=SCHEMAS.filter(schema=>selected[schema.id]===index);
  const snapshot=dataset.source?.snapshotAsOf??null;
  const base={name:dataset.name,rows:0,columns:0,duplicateRows:0,blankRequiredCells:0,blankRequiredRows:0,missingColumns:[] as string[],roleNames:roles.map(r=>r.title),snapshot,dateMismatch:!!snapshot&&snapshot!==asOf,importedAt:dataset.source?.importedAt??null,error:null as string|null};
  try{
   const [header,...rows]=parseCSV(dataset.csv);
   const names=header.map(x=>x.trim().toLowerCase().replace(/[\s-]+/g,'_'));
   if(names.some(x=>!x)||new Set(names).size!==names.length)return {...base,error:'Blank or duplicate column names. Map and correct the source.'};
   if(rows.some(r=>r.length!==names.length))return {...base,rows:rows.length,columns:names.length,error:'One or more rows have a different column count.'};
   const required=[...new Set(roles.flatMap(r=>[...r.columns]))];
   const indices=required.map(k=>names.indexOf(k)).filter(i=>i>=0);
   const missingColumns=required.filter(k=>!names.includes(k));
   const seen=new Set<string>();let duplicateRows=0,blankRequiredCells=0,blankRequiredRows=0;
   for(const row of rows){const id=JSON.stringify(row);if(seen.has(id))duplicateRows++;else seen.add(id);const blanks=indices.filter(i=>!row[i]?.trim()).length;blankRequiredCells+=blanks;if(blanks)blankRequiredRows++;}
   return {...base,rows:rows.length,columns:names.length,duplicateRows,blankRequiredCells,blankRequiredRows,missingColumns};
  }catch{return {...base,error:'CSV structure or file limits prevented inspection. Review the supplied file.'};}
 });
}
