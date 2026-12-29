import 'server-only';
import type {AIProviderAdapter,AIChatMessage,AICompletionOptions,AICompletionResponse,AICredentialDecrypted} from '../types';
import {AI_PROVIDER_CATALOG,isSafeModelName,providerStatusMessage} from '../provider-catalog';
export class AnthropicAdapter implements AIProviderAdapter {
  id='anthropic' as const;
  name=AI_PROVIDER_CATALOG.anthropic.name;
  defaultModel=AI_PROVIDER_CATALOG.anthropic.defaultModel;
  supportedModels=AI_PROVIDER_CATALOG.anthropic.models;
  async chatCompletion(messages:AIChatMessage[],options:AICompletionOptions,credential:AICredentialDecrypted):Promise<AICompletionResponse>{
    const start=Date.now(),model=options.model||this.defaultModel;
    if(!isSafeModelName(model)||credential.providerId!==this.id)throw new Error('Invalid model or credential provider mismatch');
    const system=messages.filter(m=>m.role==='system').map(m=>m.content).join('\n');
    const turns=messages.filter(m=>m.role!=='system').map(m=>({role:m.role,content:m.content}));
    const res=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'x-api-key':credential.apiKey,'anthropic-version':'2023-06-01','Content-Type':'application/json'},body:JSON.stringify({model,max_tokens:options.maxTokens??1000,temperature:options.temperature??0.2,system:system+(options.responseFormat==='json'?'\nReturn only a JSON object.':''),messages:turns.length?turns:[{role:'user',content:'Please proceed.'}]}),redirect:'error',signal:options.signal??AbortSignal.timeout(25000)});
    if(!res.ok)throw new Error(providerStatusMessage(res.status));
    const data=await res.json() as {content?:{type:string;text?:string}[];usage?:{input_tokens?:number;output_tokens?:number}};
    const text=data.content?.filter(x=>x.type==='text').map(x=>x.text??'').join('').trim();
    if(!text)throw new Error('Provider returned an empty response');
    const promptTokens=data.usage?.input_tokens,completionTokens=data.usage?.output_tokens;
    return {text,provider:this.id,model,credentialId:credential.id,latencyMs:Date.now()-start,fallbackUsed:false,usage:{promptTokens,completionTokens,totalTokens:promptTokens!==undefined&&completionTokens!==undefined?promptTokens+completionTokens:undefined}};
  }
  async testConnection(credential:AICredentialDecrypted,model?:string){
    const start=Date.now();
    try{await this.chatCompletion([{role:'user',content:'Reply with OK.'}],{model,maxTokens:96,signal:AbortSignal.timeout(15000)},credential);return {success:true,latencyMs:Date.now()-start};}
    catch(e){return {success:false,latencyMs:Date.now()-start,error:e instanceof Error && /^(HTTP \d{3}:|Invalid model|Provider returned an empty response)/.test(e.message)?e.message:'Provider connection failed or timed out; check network and model access'};}
  }
}
export const anthropicAdapter=new AnthropicAdapter();
