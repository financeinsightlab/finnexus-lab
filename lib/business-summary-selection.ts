export const MAX_SAVED_REPORTS=16;
export function selectReportSummaries<T extends {id:string}>(reports:T[],selection:string[]|null){
 const ids=new Set<string>();const unique=reports.filter(r=>{if(!r.id||ids.has(r.id))return false;ids.add(r.id);return true;});
 if(selection===null)return unique.length<=MAX_SAVED_REPORTS?unique:[];
 const selected=new Set(selection);const chosen=unique.filter(r=>selected.has(r.id));return chosen.length<=MAX_SAVED_REPORTS?chosen:[];
}
export function toggleReportSummary(ids:string[],id:string){return ids.includes(id)?ids.filter(x=>x!==id):ids.length>=MAX_SAVED_REPORTS?ids:[...ids,id];}
