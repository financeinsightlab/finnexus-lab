// lib/ai/providers/groq.ts — Groq Provider Adapter
//
// Official API endpoint: https://api.groq.com/openai/v1/chat/completions

import 'server-only';
import { providerStatusMessage, isSafeModelName } from '../provider-catalog';
import type {
  AIProviderAdapter,
  AIChatMessage,
  AICompletionOptions,
  AICompletionResponse,
  AICredentialDecrypted,
} from '../types';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

interface GroqChatResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
    finish_reason?: string;
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  error?: {
    message?: string;
    type?: string;
    code?: string;
  };
}

export class GroqProviderAdapter implements AIProviderAdapter {
  id = 'groq' as const;
  name = 'Groq';
  defaultModel = 'llama-3.3-70b-versatile';
  supportedModels = [
    'llama-3.3-70b-versatile',
    'llama-3.1-8b-instant',
    'mixtral-8x7b-32768',
    'gemma2-9b-it',
  ];

  async chatCompletion(
    messages: AIChatMessage[],
    options: AICompletionOptions,
    credential: AICredentialDecrypted
  ): Promise<AICompletionResponse> {
    const startTime = Date.now();
    if (credential.providerId !== this.id) throw new Error('Credential provider mismatch');
    const model = options.model || this.defaultModel;
    if(!isSafeModelName(model))throw new Error('Invalid model identifier');

    const body: Record<string, unknown> = {
      model,
      messages,
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens ?? 1000,
      stream: false,
    };

    if (options.responseFormat === 'json') {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${credential.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: options.signal ?? AbortSignal.timeout(25_000),
    });

    const latencyMs = Date.now() - startTime;

    if (!res.ok) {
      throw new Error(providerStatusMessage(res.status));
    }

    const data = (await res.json()) as GroqChatResponse;
    const choice = data.choices?.[0];
    const text = choice?.message?.content?.trim() ?? '';

    if (!text) {
      throw new Error('Groq returned an empty response choice');
    }

    return {
      text,
      provider: 'groq',
      model,
      credentialId: credential.id,
      usage: {
        promptTokens: data.usage?.prompt_tokens,
        completionTokens: data.usage?.completion_tokens,
        totalTokens: data.usage?.total_tokens,
      },
      latencyMs,
      fallbackUsed: false,
      raw: data,
    };
  }

  async testConnection(credential:AICredentialDecrypted,modelName?:string):Promise<{success:boolean;latencyMs:number;error?:string}> {
    const start=Date.now();
    try {
      await this.chatCompletion([{role:'user',content:'Reply with OK.'}],{model:modelName,maxTokens:96,signal:AbortSignal.timeout(15000)},credential);
      return {success:true,latencyMs:Date.now()-start};
    } catch (error) {
      const message=error instanceof Error?error.message:'';
      return {success:false,latencyMs:Date.now()-start,error:/^(HTTP \d{3}:|Invalid model|Invalid Gemini model|Groq returned an empty)/.test(message)?message:'Provider connection failed or timed out; check network and model access'};
    }
  }
}

export const groqAdapter = new GroqProviderAdapter();

