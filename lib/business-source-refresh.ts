import type {LocalDataset} from './business-data-workbench';
export type SourceProvenance={kind:'csv'|'xlsx'|'tsv'|'json'|'google-sheets'|'zoho-books'|'xero'|'shopify';importedAt:string;snapshotAsOf?:string;refreshRef?:string;refreshCount?:number};
export type ConnectedSourceInput={name:string;csv:string;asOf?:string;source:SourceProvenance;refreshExisting?:boolean};
/** Replace only the specifically identified temporary connected source after a user's explicit refresh.
 * Saved versions are independent and are never modified by this helper. */
export function mergeConnectedSource(existing:LocalDataset[],input:ConnectedSourceInput,fictional:boolean):{datasets:LocalDataset[];refreshed:boolean}{
 const current=fictional?[]:existing;
 const dataset:LocalDataset={name:input.name,csv:input.csv,source:input.source};
 if(input.refreshExisting){
  if(!input.source.refreshRef)throw Error('Refresh identifier missing. Import as a new source.');
  const matches=current.map((d,i)=>({d,i})).filter(({d})=>d.source?.refreshRef===input.source.refreshRef&&d.source?.kind===input.source.kind);
  if(matches.length!==1)throw Error('Original temporary source is unavailable. Use Import to add a new source.');
  const {d,i}=matches[0];const next=[...current];
  next[i]={...dataset,source:{...input.source,refreshCount:(d.source?.refreshCount??0)+1}};
  return {datasets:next,refreshed:true};
 }
 if(current.length>=12)throw Error('Maximum 12 datasets in one local workspace.');
 return {datasets:[...current,dataset],refreshed:false};
}

export type ConnectorEvent={time:string;operation:string;status:'success'|'error'};
export function addConnectorEvent(history:ConnectorEvent[],event:ConnectorEvent):ConnectorEvent[]{
 return [{time:event.time,operation:event.operation,status:event.status},...history].slice(0,8);
}
