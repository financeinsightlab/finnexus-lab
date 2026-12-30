// Public, non-secret provider metadata shared by admin UI and server validation.
// Only fixed, reviewed official endpoints are used by adapters.
export const AI_PROVIDER_IDS = ['gemini','groq','openai','anthropic','deepseek','mistral','openrouter','cerebras','together','fireworks'] as const;
export type AIProviderId = typeof AI_PROVIDER_IDS[number];
export const AI_PROVIDER_CATALOG: Record<AIProviderId,{name:string;defaultModel:string;models:string[]}> = {
  gemini:{name:'Google Gemini',defaultModel:'gemini-flash-latest',models:['gemini-flash-latest','gemini-3.5-flash-lite','gemini-3.8-flash']},
  groq:{name:'Groq',defaultModel:'openai/gpt-oss-20b',models:['openai/gpt-oss-20b','openai/gpt-oss-120b','qwen/qwen3.6-27b']},
  openai:{name:'OpenAI',defaultModel:'gpt-5-mini',models:['gpt-5-mini','gpt-5-nano']},
  anthropic:{name:'Anthropic Claude',defaultModel:'claude-haiku-4-5',models:['claude-haiku-4-5']},
  deepseek:{name:'DeepSeek',defaultModel:'deepseek-flash',models:['deepseek-flash','deepseek-pro']},
  mistral:{name:'Mistral AI',defaultModel:'mistral-small-latest',models:['mistral-small-latest','mistral-large-latest']},
  openrouter:{name:'OpenRouter',defaultModel:'openrouter/free',models:['openrouter/free']},
  cerebras:{name:'Cerebras',defaultModel:'gpt-oss-120b',models:['gpt-oss-120b']},
  together:{name:'Together AI (billing may apply)',defaultModel:'MiniMaxAI/MiniMax-M3.1-Flash',models:['MiniMaxAI/MiniMax-M3.1-Flash']},
  fireworks:{name:'Fireworks AI (billing may apply)',defaultModel:'accounts/fireworks/models/glm-5p3-flash',models:['accounts/fireworks/models/glm-5p3-flash']},
};
export function isAIProviderId(value: unknown): value is AIProviderId {
  return typeof value === 'string' && AI_PROVIDER_IDS.includes(value as AIProviderId);
}
export function isSafeModelName(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:/@~+-]{0,159}$/.test(value) && !value.includes('..');
}
export function providerStatusMessage(status:number):string {
  if(status===401 || status===403) return `HTTP ${status}: check API key, permissions and account access`;
  if(status===402) return 'HTTP 402: provider credits or billing required';
  if(status===404 || status===400 || status===422) return `HTTP ${status}: check selected model name and access`;
  if(status===429) return 'HTTP 429: provider rate limit or quota reached';
  return `HTTP ${status}: provider request failed`;
}
