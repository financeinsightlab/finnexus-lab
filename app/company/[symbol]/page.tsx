import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { auth } from '@/auth';
import { resolvePlan } from '@/lib/entitlements';
import {
  calculateHealthScore,
  generateAIAnalysis,
  generateDCFData,
  buildMockReport,
  type CompanyIntelligenceReport,
} from '@/lib/company-intelligence';
import CompanyIntelligenceClient from './CompanyIntelligenceClient';

interface Props {
  params: Promise<{ symbol: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { symbol } = await params;
  const upper = symbol.toUpperCase();
  return {
    title: `${upper} — Company Intelligence | Kunwar Analytics`,
    description: `Company research workspace for ${upper}. Verified company financial statements are currently unavailable; explore standalone modelling tools.`,
    robots: { index: false, follow: true },
    alternates: { canonical: `/company/${upper}` },
    openGraph: {
      title: `${upper} Company Intelligence — Kunwar Analytics`,
      description: `Company research workspace for ${upper}; data availability and valuation tools.`,
      url: `https://kunwaranalytics.in/company/${upper}`,
    },
  };
}

async function fetchCompanyReport(symbol: string, isPro: boolean, isElite: boolean): Promise<CompanyIntelligenceReport | null> {
  try {
    // Try to fetch from our own API route (handles Screener scraping)
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
    const res = await fetch(`${baseUrl}/api/company/${symbol}`, {
      next: { revalidate: 1800 },
    });

    if (res.ok) {
      return await res.json() as CompanyIntelligenceReport;
    }
  } catch {
    // Fall through to mock
  }

  // Build mock report as fallback
  return buildMockReport(symbol);
}

export default async function CompanyPage({ params }: Props) {
  const { symbol } = await params;

  // Validate symbol
  if (!symbol || symbol.length > 20 || !/^[A-Za-z0-9&-]+$/.test(symbol)) {
    notFound();
  }

  const upper = symbol.toUpperCase();

  // Get user plan
  const session = await auth();
  const plan = resolvePlan(session?.user as Parameters<typeof resolvePlan>[0]);
  const isPro = plan === 'PRO' || plan === 'ELITE' || plan === 'ENTERPRISE';
  const isElite = plan === 'ELITE' || plan === 'ENTERPRISE';

  // Build the report directly (server-side, no extra network hop)
  const mock = buildMockReport(upper);
  const latestFin = mock.financials[0] ?? null;
  const hasVerifiedFinancials = latestFin?.revenue != null && latestFin?.pat != null && latestFin?.equity != null;
  // The current server report is a null-valued placeholder, not a verified financial feed.
  // Do not calculate an investment verdict or DCF from missing numbers.
  if (!hasVerifiedFinancials) return <main className="wrap py-12">
    <Link href="/company" className="text-sm font-semibold text-brand hover:underline">← Company analysis</Link>
    <h1 className="mt-4 text-3xl font-bold text-content-primary">{upper}: Company data unavailable</h1>
    <p className="mt-3 max-w-2xl text-content-secondary">We do not currently have verified financial statements and market data for this symbol. No company-specific health score, AI investment thesis or valuation has been calculated. You can still analyze your own financial inputs in these tools.</p>
    <div className="mt-6 grid gap-3 sm:grid-cols-3">{[{href:'/tools/ratio-analyzer',name:'Ratio analysis'},{href:'/tools/dcf-valuation-model',name:'DCF valuation'},{href:'/tools/cca-valuation',name:'Comparable company analysis'}].map(t=><Link key={t.href} href={t.href} className="rounded-xl border border-border bg-surface p-5 font-semibold text-brand hover:underline">{t.name}</Link>)}</div>
  </main>;
  const healthScore = calculateHealthScore(latestFin, mock.valuation);

  let aiAnalysis = null;
  if (isPro) {
    aiAnalysis = await generateAIAnalysis(mock.profile, latestFin, mock.valuation, healthScore).catch(() => null);
  }

  const dcfData = isElite ? generateDCFData(latestFin, mock.valuation, mock.profile) : null;

  const report: CompanyIntelligenceReport = {
    ...mock,
    healthScore,
    aiAnalysis,
    dcfData,
    userPlan: plan,
  };

  return <CompanyIntelligenceClient report={report} />;
}
