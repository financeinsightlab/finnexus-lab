import {AI_PROVIDER_IDS,isAIProviderId,isSafeModelName,type AIProviderId} from './provider-catalog';
export interface AIProviderPoolEntry {provider:AIProviderId;model:string;requestsPerMinute:number;requestsPerDay:number}
export const MAX_POOL_PROVIDERS=AI_PROVIDER_IDS.length;
export function validateProviderPool(value:unknown):AIProviderPoolEntry[]|null {
 if(!Array.isArray(value)||value.length>MAX_POOL_PROVIDERS)return null;
 const seen=new Set<AIProviderId>();
 const result:AIProviderPoolEntry[]=[];
 for(const item of value){
  if(!item||typeof item!=='object'||!isAIProviderId(item.provider)||!isSafeModelName(item.model)||seen.has(item.provider)||!Number.isInteger(item.requestsPerMinute)||item.requestsPerMinute<1||item.requestsPerMinute>60||!Number.isInteger(item.requestsPerDay)||item.requestsPerDay<1||item.requestsPerDay>10000)return null;
  seen.add(item.provider);result.push({provider:item.provider,model:item.model,requestsPerMinute:item.requestsPerMinute,requestsPerDay:item.requestsPerDay});
 }
 return result;
}
export function readProviderPool(config:unknown):AIProviderPoolEntry[]{
 if(!config||typeof config!=='object'||!('providerPool' in config))return [];
 return validateProviderPool(config.providerPool)??[];
}
export interface PoolUsage {provider:AIProviderId;minuteCount:number;dayCount:number;lastUsedAt:number;cooldownUntil?:number}
export function rankAvailableProviders(pool:AIProviderPoolEntry[],usage:PoolUsage[],now:number):AIProviderPoolEntry[]{
 const data=new Map(usage.map(u=>[u.provider,u]));
 return pool.filter(p=>{const u=data.get(p.provider);return !u||(u.minuteCount<p.requestsPerMinute&&u.dayCount<p.requestsPerDay&&!(u.cooldownUntil&&u.cooldownUntil>now));}).sort((a,b)=>(data.get(a.provider)?.lastUsedAt??0)-(data.get(b.provider)?.lastUsedAt??0)||a.provider.localeCompare(b.provider));
}
