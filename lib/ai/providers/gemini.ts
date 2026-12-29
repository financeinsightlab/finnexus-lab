// lib/ai/providers/gemini.ts — Google Gemini Provider Adapter
//
// Official API endpoint: https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent

import 'server-only';
import { isSafeModelName, providerStatusMessage } from '../provider-catalog';
import type {
  AIProviderAdapter,
  AIChatMessage,
  AICompletionOptions,
  AICompletionResponse,
  AICredentialDecrypted,
} from '../types';

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
    finishReason?: string;
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

export class GeminiProviderAdapter implements AIProviderAdapter {
  id = 'gemini' as const;
  name = 'Google Gemini';
  defaultModel = 'gemini-2.0-flash';
  supportedModels = [
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-1.5-pro',
    'gemini-2.0-flash-lite-preview-02-05',
  ];

  async chatCompletion(
    messages: AIChatMessage[],
    options: AICompletionOptions,
    credential: AICredentialDecrypted
  ): Promise<AICompletionResponse> {
    const startTime = Date.now();
    if (credential.providerId !== this.id) throw new Error('Credential provider mismatch');
    const model = options.model || this.defaultModel;
    if (!isSafeModelName(model) || !/^gemini-/.test(model)) throw new Error('Invalid Gemini model identifier');
    const url = `${BASE_URL}/${encodeURIComponent(model)}:generateContent`;

    // Separate system message from conversation contents
    const systemMessage = messages.find((m) => m.role === 'system');
    const conversationMessages = messages.filter((m) => m.role !== 'system');

    // Convert to Gemini format (roles: 'user' and 'model')
    const contents = conversationMessages.map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    }));

    // If contents empty, provide a minimal fallback user prompt
    if (contents.length === 0) {
      contents.push({ role: 'user', parts: [{ text: 'Please proceed.' }] });
    }

    const requestBody: Record<string, unknown> = {
      contents,
      generationConfig: {
        temperature: options.temperature ?? 0.3,
        maxOutputTokens: options.maxTokens ?? 1000,
        ...(options.responseFormat === 'json'
          ? { responseMimeType: 'application/json' }
          : {}),
      },
    };

    if (systemMessage) {
      requestBody.systemInstruction = {
        parts: [{ text: systemMessage.content }],
      };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json', 'x-goog-api-key': credential.apiKey,
      },
      body: JSON.stringify(requestBody),
      redirect: 'error',
      signal: options.signal ?? AbortSignal.timeout(25_000),
    });

    const latencyMs = Date.now() - startTime;

    if (!res.ok) {
      throw new Error(providerStatusMessage(res.status));
    }

    const data = (await res.json()) as GeminiResponse;
    const firstCandidate = data.candidates?.[0];
    const text = firstCandidate?.content?.parts?.map((p) => p.text || '').join('') ?? '';

    if (!text.trim()) {
      throw new Error('Gemini returned an empty response candidate');
    }

    return {
      text: text.trim(),
      provider: 'gemini',
      model,
      credentialId: credential.id,
      usage: {
        promptTokens: data.usageMetadata?.promptTokenCount,
        completionTokens: data.usageMetadata?.candidatesTokenCount,
        totalTokens: data.usageMetadata?.totalTokenCount,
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
      return {success:false,latencyMs:Date.now()-start,error:/^(HTTP \d{3}:|Invalid model|Invalid Gemini model|Gemini returned an empty)/.test(message)?message:'Provider connection failed or timed out; check network and model access'};
    }
  }
}

export const geminiAdapter = new GeminiProviderAdapter();

