// lib/ai/router.ts — Task-Specific AI Routing and Model Resolution

import 'server-only';
import { prisma } from '@/lib/prisma';
import { readProviderPool } from './provider-pool';
import type { AITaskId, AITaskRouteConfig, AIProviderId } from './types';

function preferredCredential(config:unknown):string|undefined {
  if(config && typeof config==='object' && 'preferredCredentialId' in config && typeof config.preferredCredentialId==='string')return config.preferredCredentialId;
  return undefined;
}

const DEFAULT_ROUTES: Record<AITaskId, AITaskRouteConfig> = {
  'ask-kunwar': {
    taskKey: 'ask-kunwar',
    name: 'Ask Kunwar Platform Assistant',
    description: 'General intelligence, navigation, and contextual Q&A across the terminal',
    primaryProvider: 'gemini',
    primaryModel: 'gemini-2.0-flash',
    fallbackProvider: 'groq',
    fallbackModel: 'llama-3.3-70b-versatile',
    enabled: true,
    temperature: 0.2,
    maxTokens: 800,
  },
  'company-intelligence': {
    taskKey: 'company-intelligence',
    name: 'Company Intelligence & Fundamental Analyst',
    description: 'Financial statement analysis, ratios, valuation commentary and health scoring',
    primaryProvider: 'gemini',
    primaryModel: 'gemini-2.0-flash',
    fallbackProvider: 'groq',
    fallbackModel: 'llama-3.3-70b-versatile',
    enabled: true,
    temperature: 0.1,
    maxTokens: 1200,
  },
  'placement': {
    taskKey: 'placement',
    name: 'Placement Day War Room Evaluator & Coach',
    description: 'Rubric-based interview scoring, mock interviewer dialogue, career coach guidance',
    primaryProvider: 'gemini',
    primaryModel: 'gemini-2.0-flash',
    fallbackProvider: 'groq',
    fallbackModel: 'llama-3.3-70b-versatile',
    enabled: true,
    temperature: 0.2,
    maxTokens: 1000,
  },
  'research': {
    taskKey: 'research',
    name: 'Research Intelligence Synthesis',
    description: 'Deep financial research report summaries, macro analysis, case study synthesis',
    primaryProvider: 'gemini',
    primaryModel: 'gemini-2.0-flash',
    fallbackProvider: 'groq',
    fallbackModel: 'llama-3.3-70b-versatile',
    enabled: true,
    temperature: 0.2,
    maxTokens: 1500,
  },
  'learning': {
    taskKey: 'learning',
    name: 'Finance Learning & PGDM Assistant',
    description: 'Concept explanations, formula walk-throughs, study guides, and quiz feedback',
    primaryProvider: 'gemini',
    primaryModel: 'gemini-2.0-flash',
    fallbackProvider: 'groq',
    fallbackModel: 'llama-3.3-70b-versatile',
    enabled: true,
    temperature: 0.2,
    maxTokens: 900,
  },
};

export class AIRouter {
  async getRoute(taskKey: AITaskId): Promise<AITaskRouteConfig> {
    try {
      const dbRoute = await prisma.aITaskRoute.findUnique({
        where: { taskKey },
      });

      if (dbRoute) {
        return {
          taskKey: dbRoute.taskKey as AITaskId,
          name: dbRoute.name,
          description: dbRoute.description || undefined,
          primaryProvider: dbRoute.primaryProvider as AIProviderId,
          primaryModel: dbRoute.primaryModel,
          preferredCredentialId: preferredCredential(dbRoute.config),
          providerPool: readProviderPool(dbRoute.config),
          fallbackProvider: (dbRoute.fallbackProvider as AIProviderId) || null,
          fallbackModel: dbRoute.fallbackModel || null,
          enabled: dbRoute.enabled,
          temperature: dbRoute.temperature,
          maxTokens: dbRoute.maxTokens,
        };
      }
    } catch {
      // If table query fails, use memory default
    }

    return DEFAULT_ROUTES[taskKey] || DEFAULT_ROUTES['ask-kunwar'];
  }

  async getAllRoutes(): Promise<AITaskRouteConfig[]> {
    try {
      const dbRoutes = await prisma.aITaskRoute.findMany();
      if (dbRoutes.length > 0) {
        const saved = dbRoutes.map((r) => ({
          taskKey: r.taskKey as AITaskId,
          name: r.name,
          description: r.description || undefined,
          primaryProvider: r.primaryProvider as AIProviderId,
          primaryModel: r.primaryModel,
          preferredCredentialId: preferredCredential(r.config),
          providerPool: readProviderPool(r.config),
          fallbackProvider: (r.fallbackProvider as AIProviderId) || null,
          fallbackModel: r.fallbackModel || null,
          enabled: r.enabled,
          temperature: r.temperature,
          maxTokens: r.maxTokens,
        }));
        return Object.values(DEFAULT_ROUTES).map((route) => saved.find((r) => r.taskKey === route.taskKey) ?? route);
      }
    } catch {
      // ignore
    }

    return Object.values(DEFAULT_ROUTES);
  }

  async updateRoute(
    taskKey: AITaskId,
    updates: Partial<AITaskRouteConfig>
  ): Promise<AITaskRouteConfig> {
    const defaultRoute = DEFAULT_ROUTES[taskKey] || DEFAULT_ROUTES['ask-kunwar'];

    const previous = updates.providerPool !== undefined ? await prisma.aITaskRoute.findUnique({where:{taskKey},select:{config:true}}) : null;
    const oldConfig=previous?.config;
    const poolConfig=updates.providerPool===undefined?undefined:{...(oldConfig&&typeof oldConfig==='object'&&!Array.isArray(oldConfig)?oldConfig:{}),providerPool:updates.providerPool.map(p=>({provider:p.provider,model:p.model,requestsPerMinute:p.requestsPerMinute,requestsPerDay:p.requestsPerDay}))};
    const upserted = await prisma.aITaskRoute.upsert({
      where: { taskKey },
      create: {
        taskKey,
        name: updates.name || defaultRoute.name,
        description: updates.description || defaultRoute.description,
        primaryProvider: updates.primaryProvider || defaultRoute.primaryProvider,
        primaryModel: updates.primaryModel || defaultRoute.primaryModel,
        fallbackProvider: updates.fallbackProvider !== undefined ? updates.fallbackProvider : defaultRoute.fallbackProvider,
        fallbackModel: updates.fallbackModel !== undefined ? updates.fallbackModel : defaultRoute.fallbackModel,
        enabled: updates.enabled !== undefined ? updates.enabled : defaultRoute.enabled,
        temperature: updates.temperature ?? defaultRoute.temperature,
        maxTokens: updates.maxTokens ?? defaultRoute.maxTokens,
        ...(poolConfig ? {config:poolConfig} : {}),
      },
      update: {
        ...(updates.primaryProvider ? { primaryProvider: updates.primaryProvider } : {}),
        ...(updates.primaryModel ? { primaryModel: updates.primaryModel } : {}),
        ...(updates.fallbackProvider !== undefined ? { fallbackProvider: updates.fallbackProvider } : {}),
        ...(updates.fallbackModel !== undefined ? { fallbackModel: updates.fallbackModel } : {}),
        ...(updates.enabled !== undefined ? { enabled: updates.enabled } : {}),
        ...(updates.temperature !== undefined ? { temperature: updates.temperature } : {}),
        ...(updates.maxTokens !== undefined ? { maxTokens: updates.maxTokens } : {}),
        ...(poolConfig ? {config:poolConfig} : {}),
      },
    });

    return {
      taskKey: upserted.taskKey as AITaskId,
      name: upserted.name,
      description: upserted.description || undefined,
      primaryProvider: upserted.primaryProvider as AIProviderId,
      primaryModel: upserted.primaryModel,
      preferredCredentialId: preferredCredential(upserted.config),
      providerPool: readProviderPool(upserted.config),
      fallbackProvider: (upserted.fallbackProvider as AIProviderId) || null,
      fallbackModel: upserted.fallbackModel || null,
      enabled: upserted.enabled,
      temperature: upserted.temperature,
      maxTokens: upserted.maxTokens,
    };
  }
}

export const aiRouter = new AIRouter();

