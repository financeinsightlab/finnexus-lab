import {describe,it,expect,vi,afterEach} from 'vitest';
vi.mock('server-only',()=>({}));
import {CompatibleProviderAdapter} from '../lib/ai/providers/compatible';
import {AnthropicAdapter} from '../lib/ai/providers/anthropic';
import {AI_PROVIDER_IDS,isSafeModelName} from '../lib/ai/provider-catalog';
import type {AIProviderId,AICredentialDecrypted} from '../lib/ai/types';
const key='mock-secret-not-real';
const credential=(providerId:AIProviderId):AICredentialDecrypted=>({id:'fixture',providerId,label:'demo',apiKey:key,maskedKey:'mock…real',priority:1,enabled:true,status:'ACTIVE'});
afterEach(()=>vi.unstubAllGlobals());
describe('multi-provider API transport',()=>{
  it('exposes ten fixed provider IDs and rejects URL injection in model identifiers',()=>{expect(AI_PROVIDER_IDS).toHaveLength(10);expect(isSafeModelName('openrouter/free')).toBe(true);expect(isSafeModelName('https://other.test?a=1')).toBe(false);});
  it.each([['openai','https://api.openai.com/v1/chat/completions'],['mistral','https://api.mistral.ai/v1/chat/completions'],['deepseek','https://api.deepseek.com/chat/completions'],['openrouter','https://openrouter.ai/api/v1/chat/completions'],['cerebras','https://api.cerebras.ai/v1/chat/completions'],['together','https://api.together.ai/v1/chat/completions'],['fireworks','https://api.fireworks.ai/inference/v1/chat/completions']] as const)('%s sends a bounded request to its official endpoint',async(id,url)=>{
    const mock=vi.fn(async()=>new Response(JSON.stringify({choices:[{message:{content:'OK'}}],usage:{total_tokens:3}}),{status:200}));vi.stubGlobal('fetch',mock);
    const result=await new CompatibleProviderAdapter(id).chatCompletion([{role:'user',content:'Hello'}],{maxTokens:96},credential(id));
    expect(result.text).toBe('OK');expect(result.provider).toBe(id);const call=mock.mock.calls[0] as unknown as [string,RequestInit];expect(call[0]).toBe(url);expect(call[1].redirect).toBe('error');expect((call[1].headers as Record<string,string>).Authorization).toBe('Bearer '+key);
    expect(JSON.parse(String(call[1].body))[id==='openai'?'max_completion_tokens':'max_tokens']).toBe(96);
  });
  it('does not include provider error body or credential in failure diagnostics',async()=>{
    vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({error:{message:key}}),{status:401})));
    const result=await new CompatibleProviderAdapter('openrouter').testConnection(credential('openrouter'));
    expect(result.success).toBe(false);expect(result.error).toContain('401');expect(result.error).not.toContain(key);
  });
  it('treats successful HTTP with an empty answer as a failed test',async()=>{
    vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({choices:[]}),{status:200})));
    expect((await new CompatibleProviderAdapter('mistral').testConnection(credential('mistral'))).success).toBe(false);
  });
  it('uses Claude native auth and parses text blocks',async()=>{
    const mock=vi.fn(async()=>new Response(JSON.stringify({content:[{type:'text',text:'OK'}],usage:{input_tokens:2,output_tokens:1}}),{status:200}));vi.stubGlobal('fetch',mock);
    const r=await new AnthropicAdapter().chatCompletion([{role:'system',content:'Be concise'},{role:'user',content:'Hello'}],{maxTokens:96},credential('anthropic'));
    expect(r.text).toBe('OK');const call=mock.mock.calls[0] as unknown as [string,RequestInit];expect(call[0]).toBe('https://api.anthropic.com/v1/messages');expect((call[1].headers as Record<string,string>)['x-api-key']).toBe(key);expect(JSON.parse(String(call[1].body)).system).toBe('Be concise');
  });
});
