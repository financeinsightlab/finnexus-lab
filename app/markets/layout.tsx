import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import TopMarketTicker from '@/components/markets/TopMarketTicker';
import MarketNav from '@/components/markets/MarketNav';

export const metadata: Metadata = {
  title: 'Global Financial Market Terminal | KunwarAnalytics',
  description:
    'Institutional financial market intelligence terminal covering Indian equities, global indices, F&O derivatives, sovereign bonds, forex, commodities, and economic data.',
};

function MarketDataNotice() {
  return (
    <aside className="border-b border-neutral-800 bg-surface px-4 py-3 text-sm text-slate-200">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
        <p>Practice terminal. Quotes, charts and examples are illustrative. Live prices and exchange status are unavailable here.</p>
        <nav aria-label="Related market resources" className="flex flex-wrap gap-4 text-cyan-300">
          <Link prefetch={false} href="/financial-intelligence">Dated indicators</Link>
          <Link prefetch={false} href="/data-freshness">Data sources and dates</Link>
          <Link prefetch={false} href="/finance-terms">Finance terms</Link>
          <Link prefetch={false} href="/tools">Calculators</Link>
          <Link prefetch={false} href="/business-solutions">Analyze your business data</Link>
        </nav>
      </div>
    </aside>
  );
}

export default function MarketsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="market-terminal min-h-screen pt-16 bg-surface-muted text-neutral-100 flex flex-col font-sans">
      {/* 1. Scrolling Market Ticker */}
      <TopMarketTicker />

      {/* 2. Market data scope and related resources */}
      <MarketDataNotice />

      {/* 3. Persistent Terminal Navigation Bar */}
      <MarketNav />

      {/* 4. Terminal Main Viewport */}
      <div className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-4 py-5">
        {children}
      </div>

      {/* 5. Institutional Disclaimer & Attribution Footer */}
      <footer className="w-full bg-surface border-t border-neutral-800/80 py-4 px-4 text-center text-xs font-mono text-neutral-500">
        <div className="max-w-[1600px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div>
            KunwarAnalytics Financial Terminal © {new Date().getFullYear()} — Engineered for quantitative research and institutional analysis.
          </div>
          <div className="text-[11px] text-neutral-400">
            Disclaimer: For analytical and research purposes only. Not financial advice. Verify market figures with the relevant exchange.
          </div>
        </div>
      </footer>
    </div>
  );
}

