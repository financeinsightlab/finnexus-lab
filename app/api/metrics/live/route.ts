import { NextResponse } from 'next/server';
import { withCache } from '@/lib/cache';
import { getLatestMetrics } from '@/lib/financial-data';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Stored observations, or explicitly dated historical examples when storage is unavailable. */
const CACHE_KEY = 'live:metrics:v2';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

async function loadMetrics() {
    return getLatestMetrics();
}

export async function GET() {
    try {
        const points = await withCache(CACHE_KEY, loadMetrics, CACHE_TTL_MS);

        return NextResponse.json(
            {
                updatedAt: points.reduce<string | null>((latest, point) =>
                    !latest || point.observedAt > latest ? point.observedAt : latest, null),
                generatedAt: new Date().toISOString(),
                count: points.length,
                metrics: points.map((point) => ({
                    key: point.key,
                    label: point.label,
                    value: point.value,
                    unit: point.unit,
                    asOf: point.observedAt,
                    isStale: point.freshness.isStale,
                    source: point.source,
                    sourceUrl: point.sourceUrl,
                    license: point.license,
                    frequency: point.frequency,
                    delayMinutes: point.delayMinutes,
                    freshness: point.freshness,
                    provenance: {
                        source: point.source,
                        sourceUrl: point.sourceUrl,
                        license: point.license,
                        asOf: point.observedAt,
                        ageDays: point.freshness.ageDays,
                    },
                })),
            },
            {
                status: 200,
                headers: {
                    'Cache-Control': 'public, s-maxage=21600, stale-while-revalidate=86400',
                },
            },
        );
    } catch (error) {
        logger.error('Live metrics failed', {
            error: error instanceof Error ? error.message : String(error),
        });
        return NextResponse.json({ error: 'Metrics unavailable' }, { status: 502 });
    }
}
