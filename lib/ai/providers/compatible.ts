import 'server-only';
import type { AIProviderAdapter, AIChatMessage, AICompletionOptions, AICompletionResponse, AICredentialDecrypted } from '../types';
import { AI_PROVIDER_CATALOG, isSafeModelName, providerStatusMessage } from '../provider-catalog';

const ENDPOINTS = {
  openai:'https://api.openai.com/v1/chat/completions',
  deepseek:'https://api.deepseek.com/chat/completions',
  mistral:'https://api.mistral.ai/v1/chat/completions',
  openrouter:'https://openrouter.ai/api/v1/chat/completions',
  cerebras:'https://api.cerebras.ai/v1/chat/completions',
  // Fixed official OpenAI-compatible endpoints; never accept user-supplied URLs.
  together:'https://api.together.ai/v1/chat/completions',
  fireworks:'https://api.fireworks.ai/inference/v1/chat/completions',
} as const;
type CompatibleId = keyof typeof ENDPOINTS;
type ChatPayload = { choices?: {message?: {content?: string|null}}[]; usage?: {prompt_tokens?:number;completion_tokens?:number;total_tokens?:number};error?:unknown };

export class CompatibleProviderAdapter implements AIProviderAdapter {
  readonly name:string;
  readonly defaultModel:string;
  readonly supportedModels:string[];
  constructor(readonly id:CompatibleId) {
    const {name,defaultModel,models}=AI_PROVIDER_CATALOG[id];
    this.name=name;this.defaultModel=defaultModel;this.supportedModels=models;
  }
  async chatCompletion(messages:AIChatMessage[], options:AICompletionOptions, credential:AICredentialDecrypted):Promise<AICompletionResponse> {
    const start=Date.now();const model=options.model||this.defaultModel;
    if(!isSafeModelName(model)) throw new Error('Invalid model identifier');
    if(credential.providerId!==this.id) throw new Error('Credential provider mismatch');
    const body:Record<string,unknown>={model,messages,stream:false};
    if(this.id==='openai'){body.max_completion_tokens=options.maxTokens??1000;if(!/^gpt-5|^o[134]/i.test(model))body.temperature=options.temperature??0.2;}
    else {body.max_tokens=options.maxTokens??1000;body.temperature=options.temperature??0.2;}
    if(options.responseFormat==='json')body.response_format={type:'json_object'};
    const res=await fetch(ENDPOINTS[this.id],{method:'POST',headers:{Authorization:`Bearer ${credential.apiKey}`,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:options.signal??AbortSignal.timeout(25000)});
    if(!res.ok)throw new Error(providerStatusMessage(res.status));
    const data=await res.json() as ChatPayload;
    const text=data.choices?.[0]?.message?.content?.trim();
    if(!text||data.error)throw new Error('Provider returned an empty response');
    return {text,provider:this.id,model,credentialId:credential.id,latencyMs:Date.now()-start,fallbackUsed:false,usage:{promptTokens:data.usage?.prompt_tokens,completionTokens:data.usage?.completion_tokens,totalTokens:data.usage?.total_tokens}};
  }
  async testConnection(credential:AICredentialDecrypted,model?:string) {
    const start=Date.now();
    try {await this.chatCompletion([{role:'user',content:'Reply with OK.'}],{model,maxTokens:96,signal:AbortSignal.timeout(15000)},credential);return {success:true,latencyMs:Date.now()-start};}
    catch(e){return {success:false,latencyMs:Date.now()-start,error:e instanceof Error && /^(HTTP \d{3}:|Invalid model identifier|Credential provider mismatch|Provider returned an empty response)/.test(e.message)?e.message:'Provider connection failed or timed out; check network and model access'};}
  }
}
export const compatibleAdapters = (Object.keys(ENDPOINTS) as CompatibleId[]).map(id=>new CompatibleProviderAdapter(id));
