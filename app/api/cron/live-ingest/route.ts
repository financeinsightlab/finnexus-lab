import { NextResponse } from 'next/server';
import { requireCron } from '@/lib/auth-guards';
import {
    ingestFrankfurterFx,
    ingestWorldBankMacro,
} from '@/lib/financial-data';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Manual provider refresh only. The dated RBI reference table is not a live feed. */

export async function GET(request: Request) {
    const unauthorized = requireCron(request);
    if (unauthorized) return unauthorized;

    const startedAt = Date.now();
    const results: Array<{ provider: string; ok: boolean; fetched: number; inserted: number; updated: number; error?: string }> = [];

    try {
        // Ingest FX from Frankfurter (ECB reference rates)
        const fxResult = await ingestFrankfurterFx({
            base: 'USD',
            symbols: ['INR', 'EUR', 'GBP', 'JPY'],
        });
        results.push({
            provider: 'Frankfurter (ECB)',
            ok: !fxResult.error,
            fetched: fxResult.fetched,
            inserted: fxResult.inserted,
            updated: fxResult.updated,
            ...(fxResult.error ? { error: fxResult.error } : {}),
        });

        // Ingest macro indicators from World Bank
        const wbResult = await ingestWorldBankMacro();
        results.push({
            provider: 'World Bank Open Data',
            ok: !wbResult.error,
            fetched: wbResult.fetched,
            inserted: wbResult.inserted,
            updated: wbResult.updated,
            ...(wbResult.error ? { error: wbResult.error } : {}),
        });

        const totalFetched = results.reduce((sum, r) => sum + r.fetched, 0);
        const totalInserted = results.reduce((sum, r) => sum + r.inserted, 0);
        const totalUpdated = results.reduce((sum, r) => sum + r.updated, 0);
        const allOk = results.every((r) => r.ok);

        return NextResponse.json(
            {
                ok: allOk,
                ingestedAt: new Date().toISOString(),
                durationMs: Date.now() - startedAt,
                totals: { fetched: totalFetched, inserted: totalInserted, updated: totalUpdated },
                providers: results,
            },
            { status: allOk ? 200 : 207 },
        );
    } catch (error) {
        logger.error('Live ingest failed', {
            error: error instanceof Error ? error.message : String(error),
        });
        return NextResponse.json(
            { ok: false, error: 'Ingest failed', durationMs: Date.now() - startedAt },
            { status: 500 },
        );
    }
}
