import {describe,it,expect} from 'vitest';
import {validateProviderPool,readProviderPool,rankAvailableProviders,type AIProviderPoolEntry} from './provider-pool';
const pool:AIProviderPoolEntry[]=[{provider:'gemini',model:'gemini-flash-latest',requestsPerMinute:2,requestsPerDay:10},{provider:'groq',model:'openai/gpt-oss-20b',requestsPerMinute:2,requestsPerDay:10},{provider:'cerebras',model:'gpt-oss-120b',requestsPerMinute:2,requestsPerDay:10}];
describe('explicit provider pool',()=>{
 it('retains legacy fixed routing when not configured',()=>expect(readProviderPool({preferredCredentialId:'x'})).toEqual([]));
 it('permits distinct official providers only',()=>{expect(validateProviderPool(pool)).toEqual(pool);expect(validateProviderPool([...pool,pool[0]])).toBeNull();expect(validateProviderPool([{...pool[0],provider:'https://example.com'}])).toBeNull();expect(validateProviderPool([{...pool[0],requestsPerDay:0}])).toBeNull();});
 it('rotates among less recently dispatched providers',()=>expect(rankAvailableProviders(pool,[{provider:'gemini',minuteCount:1,dayCount:1,lastUsedAt:10},{provider:'groq',minuteCount:1,dayCount:2,lastUsedAt:5}],11).map(p=>p.provider)).toEqual(['cerebras','groq','gemini']));
 it('excludes shared quota exhaustion and cooldown',()=>expect(rankAvailableProviders(pool,[{provider:'gemini',minuteCount:2,dayCount:2,lastUsedAt:10},{provider:'groq',minuteCount:1,dayCount:10,lastUsedAt:7},{provider:'cerebras',minuteCount:1,dayCount:1,lastUsedAt:6,cooldownUntil:20}],11)).toEqual([]));
});
