import {describe,it,expect,vi,beforeEach} from 'vitest';
const mocks=vi.hoisted(()=>{
 const logs:Array<{id:string;provider:string;model:string;createdAt:Date;status:string;errorCategory?:string;[key:string]:unknown}>=[];
 const entries=[{provider:'gemini',model:'gemini-flash-latest',requestsPerMinute:2,requestsPerDay:5},{provider:'groq',model:'openai/gpt-oss-20b',requestsPerMinute:2,requestsPerDay:5},{provider:'cerebras',model:'gpt-oss-120b',requestsPerMinute:2,requestsPerDay:5}];
 const active=new Set(['gemini','groq','cerebras']), errors=new Map<string,string>();
 let time=0;
 const control={disabled:false,unavailable:false};
 const db={
  aIControlState:{findUnique:vi.fn(async()=>{if(control.unavailable)throw Error("Shared state unavailable");return {disabled:control.disabled};})},
  aIProviderConfig:{findUnique:vi.fn(async({where}:{where:{provider:string}})=>active.has(where.provider)?{enabled:true,credentials:[{id:where.provider+'-cred',requestLimitPerMinute:2}]}:null)},
  aIUsageLog:{
   count:vi.fn(async({where}:{where:{provider:string,createdAt:{gte:Date}}})=>logs.filter(x=>x.provider===where.provider&&x.createdAt>=where.createdAt.gte).length),
   findFirst:vi.fn(async({where}:{where:{provider:string,errorCategory?:string,createdAt?:{gte:Date}}})=>logs.filter(x=>x.provider===where.provider&&(!where.errorCategory||x.errorCategory===where.errorCategory)&&(!where.createdAt||x.createdAt>=where.createdAt.gte)).at(-1)??null),
   create:vi.fn(async({data}:{data:{provider:string,model:string,status:string,[key:string]:unknown}})=>{const id='log-'+logs.length;logs.push({...data,id,createdAt:new Date(Date.now()+time++)});return {id};}),
   update:vi.fn(async({where,data}:{where:{id:string},data:Record<string,unknown>})=>{Object.assign(logs.find(x=>x.id===where.id)!,data);return {};}),
  },
 };
 const dispatch=vi.fn(async(provider:string,model:string)=>{if(errors.has(provider))throw new Error(errors.get(provider));return {text:'OK',provider,model,latencyMs:1,fallbackUsed:false};});
 return {logs,entries,active,errors,db,dispatch,control};
});
vi.mock('server-only',()=>({}));
vi.mock('@/lib/prisma',()=>({prisma:{...mocks.db,$transaction:async(fn:(tx:typeof mocks.db)=>Promise<unknown>)=>fn(mocks.db)}}));
vi.mock('../lib/ai/router',()=>({aiRouter:{getRoute:async()=>({taskKey:'ask-kunwar',enabled:true,primaryProvider:'gemini',primaryModel:'gemini-flash-latest',fallbackProvider:'openai',fallbackModel:'gpt-5-mini',temperature:0.2,maxTokens:100,providerPool:mocks.entries})}}));
vi.mock('../lib/ai/provider-registry',()=>({aiProviderRegistry:{get:(id:string)=>({id,defaultModel:'sample',chatCompletion:async(_messages:unknown,options:{model:string})=>mocks.dispatch(id,options.model)})}}));
vi.mock('../lib/ai/credential-manager',()=>({aiCredentialManager:{selectCredential:async(id:string)=>mocks.active.has(id)?{id:id+'-cred',apiKey:'dummy-fixture-key'}:null,recordUsage:async()=>undefined}}));
import {aiGateway} from '../lib/ai/gateway';
const ask=()=>aiGateway.chat('ask-kunwar',[{role:'user',content:'fictional question'}]);
describe('approved provider pool dispatch (mocked provider and database, no network)',()=>{
 beforeEach(()=>{mocks.control.disabled=false;mocks.control.unavailable=false;mocks.logs.length=0;mocks.errors.clear();mocks.active.clear();for(const p of ['gemini','groq','cerebras'])mocks.active.add(p);mocks.dispatch.mockClear();});
 it('reserves and rotates three genuine configured choices with their selected models',async()=>{
  const results=[await ask(),await ask(),await ask()];
  expect(new Set(results.map(x=>x.provider)).size).toBe(3);
  expect(mocks.logs.every(l=>l.status==='SUCCESS')).toBe(true);
  expect(mocks.dispatch).toHaveBeenCalledTimes(3);
  expect(results.find(x=>x.provider==='gemini')?.model).toBe('gemini-flash-latest');
 });
 it('falls back on a rate-limited provider only to another approved provider',async()=>{
  mocks.errors.set('cerebras','HTTP 429: quota reached');
  const result=await ask();
  expect(result.provider).not.toBe('cerebras');
  expect(result.fallbackUsed).toBe(true);
  expect(mocks.dispatch).toHaveBeenCalledTimes(2);
  expect(mocks.logs.find(l=>l.provider==='cerebras')?.errorCategory).toBe('RATE_LIMIT');
  await ask();
  expect(mocks.dispatch.mock.calls.filter(c=>c[0]==='cerebras')).toHaveLength(1);
 });
 it('halts inference across instances when persisted admin switch is active or unavailable',async()=>{mocks.control.disabled=true;await expect(ask()).rejects.toThrow(/kill-switch/i);mocks.control.disabled=false;mocks.control.unavailable=true;await expect(ask()).rejects.toThrow(/kill-switch/i);expect(mocks.dispatch).not.toHaveBeenCalled();});
 it('fails closed when active providers have used their provider-wide minute cap',async()=>{
  mocks.active.delete('groq');mocks.active.delete('cerebras');
  await ask();await ask();
  await expect(ask()).rejects.toThrow(/local quota/);
  expect(mocks.dispatch).toHaveBeenCalledTimes(2);
  expect(mocks.dispatch.mock.calls.every(c=>c[0]==='gemini')).toBe(true);
 });
});
