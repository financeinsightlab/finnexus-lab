import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getFreshnessSummary, getLatestMetrics } from '@/lib/financial-data';
import { liveDataConnectors } from '@/lib/knowledge/live-connectors';
import { knowledgeRetrieval } from '@/lib/knowledge/retrieval';
import { GET } from '@/app/api/learning/courses/[courseSlug]/summary/route';

const db = vi.hoisted(() => ({
  metricDefinition: { findMany: vi.fn() },
  ingestionRun: { findFirst: vi.fn() },
  dataProvider: { findMany: vi.fn() },
  metricObservation: { findMany: vi.fn() },
  knowledgeChunk: { findMany: vi.fn() },
  lessonProgress: { findMany: vi.fn() },
  courseCertificate: { findFirst: vi.fn() },
}));
const authorize = vi.hoisted(() => vi.fn());
const search = vi.hoisted(() => vi.fn());
vi.mock('@/lib/knowledge/external-search', () => ({ externalKnowledgeSearch: { search } }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/prisma', () => ({ prisma: db }));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn() } }));
vi.mock('@/lib/auth-guards', () => ({ authorizeApi: authorize }));

beforeEach(() => {
  vi.resetAllMocks();
  search.mockResolvedValue({ evidencePassages: [] });
  db.ingestionRun.findFirst.mockResolvedValue(null);
  db.dataProvider.findMany.mockResolvedValue([]);
});

describe('availability and data integrity', () => {
  it('never invents a sync or a healthy provider during an outage', async () => {
    db.metricDefinition.findMany.mockRejectedValue(new Error('offline'));
    const summary = await getFreshnessSummary();
    expect(summary).toMatchObject({ availability: 'unavailable', fresh: 0, latestObservation: null, lastSuccessfulIngestion: null });
    expect(summary.providerStatus.every(p => p.status === 'UNKNOWN' && !p.lastRun)).toBe(true);
    const records = await getLatestMetrics({ limit: 2 });
    expect(records).toHaveLength(2);
    expect(records.every(m => m.freshness.isStale && m.freshness.ageDays > 14)).toBe(true);
  });

  it('keeps zero fresh observations and counts missing readings', async () => {
    db.metricDefinition.findMany.mockResolvedValue([{ observations: [] }, { observations: [{ observedAt: new Date('2024-01-01') }] }]);
    expect(await getFreshnessSummary()).toMatchObject({ total: 2, stale: 2, fresh: 0, aging: 0, lastSuccessfulIngestion: null });
  });

  it('does not manufacture stock quotes or seed the index on a public request', async () => {
    db.metricObservation.findMany.mockResolvedValue([]);
    db.knowledgeChunk.findMany.mockResolvedValue([]);
    expect(await liveDataConnectors.getLatestMarketObservations()).toEqual([]);
    expect((await knowledgeRetrieval.retrieve('current price of NIFTY')).passages).toEqual([]);
    expect(db.knowledgeChunk.findMany).toHaveBeenCalledTimes(1);
  });

  it('preserves indexed control-center documents without inventing public URLs', async () => {
    const doc = { documentId: 'internal', title: 'Notes', content: 'Valuation basics',
      document: { title: 'Finance handbook', sourceUrl: null, sourceType: 'ADMIN_UPLOAD' } };
    db.knowledgeChunk.findMany.mockResolvedValue([doc, doc]);
    const result = await knowledgeRetrieval.retrieve('Valuation');
    expect(result.passages).toHaveLength(1);
    expect(result.passages[0]).toMatchObject({ title: 'Finance handbook', url: '', sourceType: 'ADMIN_UPLOAD' });
  });

  it('can use the configured search fallback without rebuilding an empty index', async () => {
    db.knowledgeChunk.findMany.mockResolvedValue([]);
    search.mockResolvedValue({ evidencePassages: [{ title: 'Guide', url: 'https://example.org/guide', snippet: 'Research' }] });
    const result = await knowledgeRetrieval.retrieve('Research');
    expect(result.passages[0].url).toBe('https://example.org/guide');
    expect(result.usedExternalSearch).toBe(true);
  });

  it('rejects anonymous progress requests before doing any course reads', async () => {
    authorize.mockResolvedValue({ ok: false, response: new Response(null, { status: 401 }) });
    const r = await GET(new Request('http://localhost/'), { params: Promise.resolve({ courseSlug: 'academy-excel' }) });
    expect(r.status).toBe(401);
    expect(db.lessonProgress.findMany).not.toHaveBeenCalled();
  });

  it('scopes personal data to the signed-in user and disables shared caching', async () => {
    authorize.mockResolvedValue({ ok: true, user: { id: 'alice' } });
    db.lessonProgress.findMany.mockResolvedValue([]);
    db.courseCertificate.findFirst.mockResolvedValue(null);
    const r = await GET(new Request('http://localhost/?userId=bob'), { params: Promise.resolve({ courseSlug: 'academy-excel' }) });
    expect(r.status).toBe(200);
    expect(r.headers.get('Cache-Control')).toBe('private, no-store');
    for (const query of [db.lessonProgress.findMany, db.courseCertificate.findFirst]) {
      expect(query.mock.calls[0][0].where.userId).toBe('alice');
    }
    expect(await r.json()).toMatchObject({ certificate: false, completed: [] });
  });
});
