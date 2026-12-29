'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, TrendingUp, Zap, Target, ArrowRight } from 'lucide-react';

const POPULAR_COMPANIES = [
  { symbol: 'RELIANCE', name: 'Reliance Industries', sector: 'Conglomerate' },
  { symbol: 'TCS', name: 'TCS', sector: 'IT Services' },
  { symbol: 'HDFCBANK', name: 'HDFC Bank', sector: 'Banking' },
  { symbol: 'INFY', name: 'Infosys', sector: 'IT Services' },
  { symbol: 'ICICIBANK', name: 'ICICI Bank', sector: 'Banking' },
  { symbol: 'WIPRO', name: 'Wipro', sector: 'IT Services' },
  { symbol: 'BAJFINANCE', name: 'Bajaj Finance', sector: 'NBFC' },
  { symbol: 'MARUTI', name: 'Maruti Suzuki', sector: 'Automobiles' },
  { symbol: 'TATAMOTORS', name: 'Tata Motors', sector: 'Automobiles' },
  { symbol: 'ONGC', name: 'ONGC', sector: 'Oil & Gas' },
  { symbol: 'SUNPHARMA', name: 'Sun Pharma', sector: 'Pharma' },
  { symbol: 'LT', name: 'Larsen & Toubro', sector: 'Infrastructure' },
];

const FEATURES = [
  { icon: <TrendingUp size={22} className="text-brand" />, title: 'Financial Health Score', desc: 'Evaluate profitability, leverage, growth and efficiency when actual financial statements are available' },
  { icon: <Zap size={22} className="text-warning" />, title: 'AI Investment Thesis', desc: 'AI-assisted research requires verified financial inputs and an available provider' },
  { icon: <Target size={22} className="text-accent-violet" />, title: 'Auto DCF Model', desc: 'Model a five-year cash-flow forecast and test valuation assumptions in the standalone DCF tool' },
];

export default function CompanySearchClient() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSearch = useCallback((symbol: string) => {
    if (!/^[A-Za-z0-9&-]{1,20}$/.test(symbol.trim())) return;
    setLoading(true);
    router.push(`/company/${encodeURIComponent(symbol.trim().toUpperCase())}`);
  }, [router]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSearch(query);
  };

  return (
    <div className="min-h-screen bg-background text-content-primary">
      {/* Hero Section */}
      <section className="relative py-10 sm:py-12 overflow-hidden">
        <div className="absolute inset-0 cinema-mesh opacity-40" />
        <div className="absolute top-1/4 left-1/3 w-80 h-80 rounded-full bg-cinema-glow-blue/15 blur-[100px]" />
        <div className="absolute bottom-1/4 right-1/3 w-80 h-80 rounded-full bg-cinema-violet/15 blur-[100px]" />

        <div className="wrap relative z-10 text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-surface border border-cinema-cyan/30 text-brand text-sm font-medium mb-8">
            <Zap size={14} />
            India Company Intelligence Hub
          </div>

          <h2 className="text-3xl md:text-4xl font-bold text-content-primary mb-4 leading-tight">Understand the company behind the stock.</h2>

          <p className="text-xl text-content-secondary max-w-2xl mx-auto mb-12 leading-relaxed">
            Explore company profiles and learn how profitability, leverage, cash flow and valuation fit together. Company-specific financials are currently unavailable where no verified source is connected. Use the standalone models below to calculate with your own inputs.
          </p>

          {/* Search Bar */}
          <form onSubmit={handleSubmit} className="max-w-xl mx-auto mb-4">
            <div className="relative">
              <Search
                size={20}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-content-muted z-10"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value.toUpperCase())}
                aria-label="Company ticker symbol"
                placeholder="Enter NSE symbol (e.g. RELIANCE, TCS, HDFCBANK)"
                className="w-full pl-12 pr-36 py-4 text-base bg-surface-muted border border-border rounded-2xl text-content-primary placeholder-gray-500 focus:outline-none focus:border-cinema-cyan/50 focus:ring-2 focus:ring-cinema-cyan/20 transition-all"
                disabled={loading}
                autoComplete="off"
              />
              <button
                type="submit"
                disabled={loading || !/^[A-Za-z0-9&-]{1,20}$/.test(query.trim())}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-5 py-2.5 bg-primary text-primary-foreground font-semibold text-sm rounded-xl hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-2"
              >
                {loading ? (
                  <span className="inline-block w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                ) : (
                  <>Analyze <ArrowRight size={14} /></>
                )}
              </button>
            </div>
          </form>
          <p className="text-xs text-content-muted mb-16">
            Company data availability varies. No unverified health scores or market prices are promised.
          </p>

          {/* Feature Pills */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-surface border border-border rounded-2xl p-4 text-left">
                <div className="mb-2">{f.icon}</div>
                <h3 className="text-sm font-semibold text-content-primary mb-1">{f.title}</h3>
                <p className="text-xs text-content-muted leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Popular Companies */}
      <section className="py-8 relative">
        <div className="absolute inset-0 cinema-grid opacity-20" />
        <div className="wrap relative z-10">
          <h2 className="text-lg font-semibold text-content-secondary mb-6 text-center uppercase tracking-wider">
            Popular Companies
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {POPULAR_COMPANIES.map((co) => (
              <button
                key={co.symbol}
                onClick={() => handleSearch(co.symbol)}
                className="bg-surface border border-border rounded-xl p-4 text-left hover:border-cinema-cyan/40 hover:bg-surface-muted transition-all group"
              >
                <div className="text-xs font-mono font-bold text-brand mb-1 group-hover:text-content-primary transition-colors">
                  {co.symbol}
                </div>
                <div className="text-xs text-content-primary font-medium truncate">{co.name}</div>
                <div className="text-xs text-content-muted mt-0.5 truncate">{co.sector}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Value Proposition */}
      <section className="py-10 border-t border-border-subtle">
        <div className="wrap">
          <div className="grid md:grid-cols-3 gap-8 text-center">
            {[
              {href:'/tools/ratio-analyzer',label:'Financial ratio analysis',desc:'Calculate profitability, liquidity and leverage using financial statements.'},
              {href:'/tools/dcf-valuation-model',label:'DCF valuation calculator',desc:'Estimate value from your own cash-flow and discount-rate assumptions.'},
              {href:'/tools/cca-valuation',label:'Comparable company valuation',desc:'Compare selected peer multiples with disclosed assumptions.'},
            ].map((stat) => (
              <Link key={stat.href} href={stat.href} className="bg-surface border border-border rounded-2xl p-6 hover:border-brand/60">
                <div className="text-lg font-semibold text-brand mb-2">{stat.label}</div>
                <div className="text-sm text-content-secondary">{stat.desc}</div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
