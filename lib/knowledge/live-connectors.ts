// lib/knowledge/live-connectors.ts — Live Application Data Connectors
//
// Mandate: Never answer live market price or deterministic financial calculation
// questions from stale RAG passages.

import 'server-only';
import { prisma } from '@/lib/prisma';
import type { LiveMarketDataSnippet } from './types';

const LIVE_MARKET_KEYWORDS = [
  'nifty',
  'sensex',
  'bank nifty',
  'g-sec',
  '10y yield',
  'brent crude',
  'usdinr',
  'gold price',
  'live price',
  'current price',
  'market status',
];

export class LiveDataConnectors {
  isLiveMarketQuery(query: string): boolean {
    const q = query.toLowerCase();
    return LIVE_MARKET_KEYWORDS.some((kw) => q.includes(kw));
  }

  async getLatestMarketObservations(): Promise<LiveMarketDataSnippet[]> {
    try {
      // Check MetricObservation table
      const observations = await prisma.metricObservation.findMany({
        where: { metric: { isActive: true }, observedAt: { lte: new Date() } },
        take: 10,
        orderBy: { observedAt: 'desc' },
        include: { metric: { include: { sourceProvider: true } } },
      });

      if (observations.length > 0) {
        return observations.map((obs) => ({
          symbol: `${obs.metric.label || obs.metric.key} (${obs.metric.unit})`,
          price: Number(obs.value),
          change: 0,
          changePercent: 0,
          lastUpdated: obs.observedAt.toISOString(),
          source: obs.metric.sourceProvider.name,
        }));
      }
    } catch {
      // ignore
    }

    return [];
  }

  buildLiveMarketContext(snippets: LiveMarketDataSnippet[]): string {
    if (!snippets.length) return '';
    const lines = snippets.map(s =>
      `${s.symbol}: ${s.price} | Source: ${s.source} | Observed: ${s.lastUpdated}`
    );
    return `[Historical observations only. Never quote these as current prices.]\n${lines.join('\n')}`;
  }
}

export const liveDataConnectors = new LiveDataConnectors();
