// lib/ai/gateway.ts — Central AI Gateway
//
// Mandate: Single entry point for all platform AI interactions.
// Supports: Primary dispatch, intelligent credential selection, circuit breaking,
// max 1 fallback attempt, and institutional usage tracking.

import 'server-only';
import { prisma } from '@/lib/prisma';
import { aiProviderRegistry } from './provider-registry';
import { aiCredentialManager } from './credential-manager';
import { aiRouter } from './router';
import { rankAvailableProviders, type AIProviderPoolEntry, type PoolUsage } from './provider-pool';
import type {
  AITaskId,
  AIChatMessage,
  AICompletionOptions,
  AICompletionResponse,
  AIProviderId,
} from './types';

export class AIGatewayError extends Error {
  constructor(
    message: string,
    public code: 'KILL_SWITCH' | 'NO_CREDENTIALS' | 'RATE_LIMIT' | 'TIMEOUT' | 'ALL_PROVIDERS_FAILED' | 'DISABLED',
    public originalError?: unknown
  ) {
    super(message);
    this.name = 'AIGatewayError';
  }
}

// Global kill switch state
let globalKillSwitch = false;

export function setGlobalAiKillSwitch(disabled: boolean): void {
  globalKillSwitch = disabled;
}

export function isGlobalAiKillSwitchActive(): boolean {
  return globalKillSwitch || process.env.AI_EMERGENCY_KILL_SWITCH === 'true';
}


// The sync switch remains an explicit process-level emergency override for tests
// and environment flags; administrator controls persist across server instances.
// Fail closed if the shared state cannot be read, rather than accidentally
// sending provider requests while a remote administrator has stopped inference.
export async function isPersistedAiKillSwitchActive():Promise<boolean>{
  if(isGlobalAiKillSwitchActive())return true;
  try{
    const state=await prisma.aIControlState.findUnique({where:{id:'global'},select:{disabled:true}});
    return state?.disabled??false;
  }catch{return true;}
}

function isEligibleForFallback(error: unknown): boolean {
  if (!error) return false;
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  // Rate limit, timeout, 5xx, network drops, empty candidate
  return (
    msg.includes('no operational credentials') || msg.includes('401') || msg.includes('403') || msg.includes('404') || msg.includes('402') || msg.includes('400') || msg.includes('422') ||
    msg.includes('429') ||
    msg.includes('rate limit') || msg.includes('quota') ||
    msg.includes('timeout') ||
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('network') ||
    msg.includes('empty') ||
    msg.includes('fetch failed') ||
    msg.includes('econnreset')
  );
}

class CentralAIGateway {
  /**
   * Main text chat completion method
   */
  async chat(
    task: AITaskId,
    messages: AIChatMessage[],
    options: AICompletionOptions = {}
  ): Promise<AICompletionResponse> {
    if (await isPersistedAiKillSwitchActive()) {
      throw new AIGatewayError('AI system is temporarily disabled by global emergency kill-switch.', 'KILL_SWITCH');
    }

    const route = await aiRouter.getRoute(task);
    if (!route.enabled) {
      throw new AIGatewayError(`AI task "${task}" is disabled by administrator.`, 'DISABLED');
    }

    const mergedOptions: AICompletionOptions = {
      ...options,
      model: options.model || route.primaryModel,
      temperature: options.temperature ?? route.temperature,
      maxTokens: options.maxTokens ?? route.maxTokens,
    };

    if (route.providerPool?.length) {
      return this.chatWithApprovedPool(task,messages,mergedOptions,route.providerPool);
    }

    let primaryError: unknown = null;
    let primaryCredentialId: string | undefined;

    // 1. Primary Provider Attempt
    const primaryAdapter = aiProviderRegistry.get(route.primaryProvider);
    if (primaryAdapter) {
      const cred = await aiCredentialManager.selectCredential(route.primaryProvider, route.preferredCredentialId);
      if (cred) {
        primaryCredentialId = cred.id;
        try {
          const result = await primaryAdapter.chatCompletion(messages, mergedOptions, cred);

          // Success — record metrics
          await aiCredentialManager.recordUsage(cred.id, true);
          this.logUsageAsync({
            task,
            provider: route.primaryProvider,
            model: mergedOptions.model || route.primaryModel,
            credentialId: cred.id,
            status: 'SUCCESS',
            latencyMs: result.latencyMs,
            promptTokens: result.usage?.promptTokens,
            completionTokens: result.usage?.completionTokens,
            totalTokens: result.usage?.totalTokens,
            fallbackUsed: false,
          });

          return result;
        } catch (err) {
          const errMsg = (err instanceof Error ? err.message : String(err)).replaceAll(cred.apiKey, '[redacted]');
          primaryError = new Error(errMsg);
          await aiCredentialManager.recordUsage(cred.id, false, errMsg);
          console.warn(`[AI Gateway] Primary provider (${route.primaryProvider}) failed for task "${task}":`, errMsg);
        }
      } else {
        primaryError = new Error(`No operational credentials for primary provider "${route.primaryProvider}"`);
      }
    }

    // 2. Check Fallback Eligibility
    const canFallback =
      !options.signal?.aborted &&
      route.fallbackProvider &&
      route.fallbackProvider !== route.primaryProvider &&
      (primaryError === null || isEligibleForFallback(primaryError));

    if (canFallback && route.fallbackProvider) {
      const fallbackAdapter = aiProviderRegistry.get(route.fallbackProvider);
      if (fallbackAdapter) {
        const fallbackCred = await aiCredentialManager.selectCredential(route.fallbackProvider);
        if (fallbackCred) {
          const fallbackOptions: AICompletionOptions = {
            ...mergedOptions,
            model: route.fallbackModel || fallbackAdapter.defaultModel,
          };

          try {
            const fallbackResult = await fallbackAdapter.chatCompletion(
              messages,
              fallbackOptions,
              fallbackCred
            );

            // Success on fallback
            fallbackResult.fallbackUsed = true;
            await aiCredentialManager.recordUsage(fallbackCred.id, true);

            this.logUsageAsync({
              task,
              provider: route.primaryProvider,
              model: mergedOptions.model || route.primaryModel,
              credentialId: primaryCredentialId,
              status: 'FALLBACK_TRIGGERED',
              latencyMs: fallbackResult.latencyMs,
              promptTokens: fallbackResult.usage?.promptTokens,
              completionTokens: fallbackResult.usage?.completionTokens,
              totalTokens: fallbackResult.usage?.totalTokens,
              fallbackUsed: true,
              fallbackProvider: route.fallbackProvider,
              fallbackModel: fallbackOptions.model,
            });

            return fallbackResult;
          } catch (fallbackErr) {
            const errMsg = (fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr)).replaceAll(fallbackCred.apiKey, '[redacted]');
            await aiCredentialManager.recordUsage(fallbackCred.id, false, errMsg);
            console.warn(`[AI Gateway] Fallback provider (${route.fallbackProvider}) also failed for task "${task}":`, errMsg);
          }
        }
      }
    }

    // Both primary and fallback failed or no credentials available
    const finalErrMessage = primaryError instanceof Error ? primaryError.message : 'All AI providers unavailable';
    this.logUsageAsync({
      task,
      provider: route.primaryProvider,
      model: mergedOptions.model || route.primaryModel,
      credentialId: primaryCredentialId,
      status: 'ERROR',
      latencyMs: 0,
      fallbackUsed: false,
      errorCategory: primaryError && isEligibleForFallback(primaryError) ? 'NETWORK_OR_RATE_LIMIT' : 'PROVIDER_FAILURE',
      errorMessage: finalErrMessage.slice(0, 200),
    });

    throw new AIGatewayError(finalErrMessage, 'ALL_PROVIDERS_FAILED', primaryError);
  }

  /**
   * Explicitly selected providers only. Reserve a provider-wide usage slot before
   * sending a request. Serializable DB transaction prevents two simultaneous
   * pool dispatches from exceeding the same local cap. Provider quotas still
   * govern actual account/project/token access; never rotate keys to evade them.
   */
  private async chatWithApprovedPool(task:AITaskId,messages:AIChatMessage[],options:AICompletionOptions,pool:AIProviderPoolEntry[]):Promise<AICompletionResponse>{
    const excluded=new Set<AIProviderId>();
    let lastError:unknown;
    for(let attempt=0;attempt<2&&!options.signal?.aborted;attempt++){
      let reservation:{id:string;entry:AIProviderPoolEntry}|null=null;
      for(let retry=0;retry<2&&!reservation;retry++){
        try{
          reservation=await prisma.$transaction(async tx=>{
            const now=new Date(),minute=new Date(now.getTime()-60_000),day=new Date(now);
            day.setUTCHours(0,0,0,0);
            const candidates=pool.filter(p=>!excluded.has(p.provider));
            const usage:PoolUsage[]=[];const eligible:AIProviderPoolEntry[]=[];
            for(const entry of candidates){
              const provider=await tx.aIProviderConfig.findUnique({where:{provider:entry.provider},select:{enabled:true,credentials:{where:{enabled:true,status:{in:['ACTIVE','RATE_LIMITED']},lastTestedAt:{not:null},OR:[{cooldownUntil:null},{cooldownUntil:{lte:now}}]},select:{id:true,requestLimitPerMinute:true},orderBy:{requestLimitPerMinute:'asc'},take:1}}});
              if(!provider?.enabled||!provider.credentials.length){excluded.add(entry.provider);continue;} const credentialLimit=provider.credentials[0].requestLimitPerMinute; const effectiveLimit=Math.min(entry.requestsPerMinute,credentialLimit??entry.requestsPerMinute);if(effectiveLimit<1){excluded.add(entry.provider);continue;}eligible.push({...entry,requestsPerMinute:effectiveLimit});
              const minuteCount=await tx.aIUsageLog.count({where:{provider:entry.provider,createdAt:{gte:minute}}});
              const dayCount=await tx.aIUsageLog.count({where:{provider:entry.provider,createdAt:{gte:day}}});
              const previous=await tx.aIUsageLog.findFirst({where:{provider:entry.provider},orderBy:{createdAt:'desc'},select:{createdAt:true}});
              const limited=await tx.aIUsageLog.findFirst({where:{provider:entry.provider,errorCategory:'RATE_LIMIT',createdAt:{gte:minute}},orderBy:{createdAt:'desc'},select:{createdAt:true}});
              usage.push({provider:entry.provider,minuteCount,dayCount,lastUsedAt:previous?.createdAt.getTime()??0,cooldownUntil:limited?limited.createdAt.getTime()+60_000:undefined});
            }
            const entry=rankAvailableProviders(eligible,usage,now.getTime())[0];
            if(!entry)return null;
            const slot=await tx.aIUsageLog.create({data:{task,provider:entry.provider,model:entry.model,status:'IN_FLIGHT',latencyMs:0,fallbackUsed:attempt>0},select:{id:true}});
            return {id:slot.id,entry};
          },{isolationLevel:'Serializable'});
          if(!reservation)break;
        }catch(error){
          // A concurrent reservation conflict may be retried once, but database failure fails closed.
          if(retry===1)throw new AIGatewayError('Provider pool usage could not be reserved. Try again later.','RATE_LIMIT',error);
        }
      }
      if(!reservation)break;
      const {id,entry}=reservation;
      excluded.add(entry.provider);
      const adapter=aiProviderRegistry.get(entry.provider);
      const cred=await aiCredentialManager.selectCredential(entry.provider,undefined,true);
      // Pool dispatch requires an explicitly enabled, tested DB credential, never an environment bootstrap.
      if(!adapter||!cred||cred.id.startsWith('env-')){
        await prisma.aIUsageLog.update({where:{id},data:{status:'ERROR',errorCategory:'NO_CREDENTIALS',errorMessage:'No enabled tested credential'}});
        continue;
      }
      if(options.signal?.aborted){
        await prisma.aIUsageLog.update({where:{id},data:{status:'ERROR',errorCategory:'TIMEOUT',errorMessage:'Request cancelled before dispatch'}});
        break;
      }
      let result:AICompletionResponse;
      try{
        result=await adapter.chatCompletion(messages,{...options,model:entry.model},cred);
      }catch(error){
        const message=(error instanceof Error?error.message:String(error)).replaceAll(cred.apiKey,'[redacted]');
        lastError=new Error(message);
        await aiCredentialManager.recordUsage(cred.id,false,message);
        const errorCategory=/429|rate limit|quota/i.test(message)?'RATE_LIMIT':'PROVIDER_FAILURE';
        await prisma.aIUsageLog.update({where:{id},data:{credentialId:cred.id,status:'ERROR',errorCategory,errorMessage:message.slice(0,200)}}).catch(()=>undefined);
        if(!isEligibleForFallback(lastError))break;
        continue;
      }
      // Never dispatch a second inference because post-success telemetry failed.
      result.fallbackUsed=attempt>0;
      await aiCredentialManager.recordUsage(cred.id,true);
      await prisma.aIUsageLog.update({where:{id},data:{credentialId:cred.id,status:'SUCCESS',latencyMs:result.latencyMs,promptTokens:result.usage?.promptTokens,completionTokens:result.usage?.completionTokens,totalTokens:result.usage?.totalTokens,fallbackUsed:attempt>0}}).catch(()=>undefined);
      return result;
    }
    throw new AIGatewayError('Configured AI providers are unavailable or at their local quota. Try later.','ALL_PROVIDERS_FAILED',lastError);
  }

  /**
   * JSON completion helper with automatic schema extraction and validation
   */
  async json<T = unknown>(
    task: AITaskId,
    messages: AIChatMessage[],
    options: AICompletionOptions = {}
  ): Promise<{ data: T; response: AICompletionResponse }> {
    const response = await this.chat(task, messages, {
      ...options,
      responseFormat: 'json',
    });

    const trimmed = response.text.trim();
    let parsed: unknown;

    try {
      parsed = JSON.parse(trimmed);
    } catch {
      // Try extracting json substring if models wraps in markdown blocks
      const jsonMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/) || trimmed.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[1] || jsonMatch[0]);
      } else {
        throw new Error('AI response did not contain valid JSON structure');
      }
    }

    return {
      data: parsed as T,
      response,
    };
  }

  private async logUsageAsync(data: {
    task: string;
    provider: string;
    model: string;
    credentialId?: string;
    status: string;
    latencyMs: number;
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
    fallbackUsed: boolean;
    fallbackProvider?: string;
    fallbackModel?: string;
    errorCategory?: string;
    errorMessage?: string;
  }): Promise<void> {
    try {
      await prisma.aIUsageLog.create({
        data: {
          task: data.task,
          provider: data.provider,
          model: data.model,
          credentialId: data.credentialId && !data.credentialId.startsWith('env-') ? data.credentialId : null,
          status: data.status,
          latencyMs: data.latencyMs,
          promptTokens: data.promptTokens,
          completionTokens: data.completionTokens,
          totalTokens: data.totalTokens,
          fallbackUsed: data.fallbackUsed,
          fallbackProvider: data.fallbackProvider,
          fallbackModel: data.fallbackModel,
          errorCategory: data.errorCategory,
          errorMessage: data.errorMessage,
        },
      });
    } catch {
      // Non-blocking log insert
    }
  }
}

export const aiGateway = new CentralAIGateway();

