'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { runRatios, parseRatioInputs, ratioInputsToQuery, RATIO_DEFAULTS } from '@/lib/finance/ratios';

/* PGDM Finance Lab — Ratio Analyzer
   Matches lectures: F06 · Three-Statement Architecture & DCF (credit analysis) */

const inp =
  'w-full bg-surface border border-border rounded-xl px-3.5 py-2.5 text-content-primary text-sm font-mono focus:outline-none focus:border-brand transition-colors';
const lbl = 'text-[11px] font-bold uppercase tracking-widest text-content-muted mb-1.5 block';

function NumField({
  label, value, onChange, step = 1,
}: { label: string; value: number; onChange: (v: number) => void; step?: number }) {
  return (
    <div>
      <label className={lbl}>{label}</label>
      <div className="relative">
        <input
          type="number" step={step} value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className={inp}
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-content-muted text-xs font-mono">₹cr</span>
      </div>
    </div>
  );
}

type Band = 'good' | 'watch' | 'risk';

function judge(value: number, low: number, high: number, invert = false): Band | null {
  if (!Number.isFinite(value)) return null;
  let b: Band;
  if (value < low) b = invert ? 'good' : 'risk';
  else if (value > high) b = invert ? 'risk' : 'good';
  else b = 'watch';
  return b;
}

const bandStyle: Record<Band, string> = {
  good: 'bg-success-muted text-success border-success/30',
  watch: 'bg-warning-muted text-warning border-warning/30',
  risk: 'bg-error-muted text-error border-error/30',
};
const bandLabel: Record<Band, string> = { good: 'STRONG', watch: 'WATCH', risk: 'STRETCHED' };

function RatioRow({ name, value, unit, band, note }: { name: string; value: string; unit: string; band: Band | null; note: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[11rem_5rem_auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1 py-2.5 border-b border-border-subtle last:border-0">
      <div className="min-w-0 sm:w-44 sm:shrink-0">
        <p className="text-sm font-semibold text-content-primary">{name}</p>
        <p className="text-[10px] text-content-muted font-mono">{unit}</p>
      </div>
      <p className="text-lg font-mono font-bold text-brand text-right sm:w-20 sm:shrink-0">{value}</p>
      {band ? (
        <span className={`col-span-2 sm:col-span-1 justify-self-start mt-1 shrink-0 text-[9px] font-bold tracking-widest border rounded-full px-2 py-0.5 ${bandStyle[band]}`}>
          {bandLabel[band]}
        </span>
      ) : (
        <span className="col-span-2 sm:col-span-1 justify-self-start mt-1 shrink-0 text-[9px] font-bold tracking-widest border rounded-full px-2 py-0.5 bg-surface-muted text-content-muted border-border">—</span>
      )}
      <p className="col-span-2 sm:col-span-1 text-[11px] text-content-secondary leading-snug pt-1">{note}</p>
    </div>
  );
}

const DEFAULTS = {
  revenue: 500, cogs: 300, ebitda: 85, dep: 20, ebit: 65, interest: 18, pat: 34,
  cash: 25, inventory: 60, receivables: 75, currentAssets: 200, currentLiabilities: 130,
  payables: 55, totalDebt: 160, equity: 190, totalAssets: 430,
};

const PRESETS: Record<string, typeof DEFAULTS> = {
  default: DEFAULTS,
  itServices: {
    revenue: 1000, cogs: 620, ebitda: 250, dep: 30, ebit: 220, interest: 2, pat: 170,
    cash: 320, inventory: 0, receivables: 180, currentAssets: 550, currentLiabilities: 120,
    payables: 60, totalDebt: 10, equity: 650, totalAssets: 780,
  },
  manufacturing: {
    revenue: 800, cogs: 560, ebitda: 110, dep: 45, ebit: 65, interest: 28, pat: 28,
    cash: 30, inventory: 120, receivables: 110, currentAssets: 280, currentLiabilities: 210,
    payables: 95, totalDebt: 260, equity: 220, totalAssets: 690,
  },
  retail: {
    revenue: 600, cogs: 420, ebitda: 45, dep: 15, ebit: 30, interest: 8, pat: 16,
    cash: 40, inventory: 35, receivables: 10, currentAssets: 90, currentLiabilities: 140,
    payables: 90, totalDebt: 50, equity: 70, totalAssets: 260,
  },
};

export default function RatioAnalyzerCalc() {
  const [f, setF] = useState(DEFAULTS);
  const [copied, setCopied] = useState(false);
  const set = (k: keyof typeof DEFAULTS) => (v: number) => setF((s) => ({ ...s, [k]: Number.isFinite(v) ? v : 0 }));
  const [linkCopied, setLinkCopied] = useState(false);
  const AUTOSAVE_KEY = 'ka_ratios_autosave_v1';
  useEffect(() => {
    try {
      let base = RATIO_DEFAULTS;
      const saved = localStorage.getItem(AUTOSAVE_KEY);
      if (saved) base = parseRatioInputs(JSON.parse(saved));
      const params = new URLSearchParams(window.location.search);
      if ([...params.keys()].length > 0) base = parseRatioInputs(Object.fromEntries(params.entries()), base);
      setF(base);
    } catch { /* keep defaults */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(f)); } catch { /* private mode */ }
  }, [f]);
  const copyShareLink = async () => {
    try { await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?${ratioInputsToQuery(f)}`); } catch { /* blocked */ }
    setLinkCopied(true); setTimeout(() => setLinkCopied(false), 2000);
  };

  // All 18 ratios + DuPont come from the tested engine (lib/finance/ratios.ts);
  // null = not meaningful → NaN keeps the existing NM display contract.
  const isNegEquity = f.equity <= 0;
  const isZeroInterest = f.interest === 0;
  const r = runRatios(f);
  const nm = (v: number | null) => (v === null ? NaN : v);
  const current = nm(r.currentRatio);
  const quick = nm(r.quickRatio);
  const cashR = nm(r.cashRatio);
  const grossM = nm(r.grossMarginPct);
  const ebitdaM = nm(r.ebitdaMarginPct);
  const ebitM = nm(r.operatingMarginPct);
  const netM = nm(r.netMarginPct);
  const roa = nm(r.roaPct);
  const roe = nm(r.roePct);
  const roce = nm(r.rocePct);
  const de = isNegEquity ? Infinity : nm(r.debtEquity);
  const debtRatio = nm(r.debtRatio);
  const intCov = isZeroInterest ? Infinity : nm(r.interestCoverage);
  const invDays = nm(r.inventoryDays);
  const recDays = nm(r.receivableDays);
  const payDays = nm(r.payableDays);
  const ccc = nm(r.cashConversionCycleDays);
  const at = nm(r.assetTurnover);
  const eqMult = nm(r.dupont?.equityMultiplier ?? null);
  const dupontCheck = nm(r.dupont?.roePct ?? null);

  const fmt = (v: number, d = 2) => {
    if (!Number.isFinite(v)) {
      if (v === Infinity) return '∞ (No Debt/Cover)';
      return 'NM (Not Meaningful)';
    }
    return v.toFixed(d);
  };
  const pct = (v: number) => {
    if (!Number.isFinite(v)) return 'NM (Neg Equity)';
    return `${v.toFixed(1)}%`;
  };

  const copySummary = () => {
    const summary = `Kunwar Analytics — 18 Financial Ratios Summary
----------------------------------------
Liquidity:
- Current Ratio: ${fmt(current)}x
- Quick Ratio: ${fmt(quick)}x
- Cash Ratio: ${fmt(cashR)}x

Profitability:
- Gross Margin: ${pct(grossM)}
- EBITDA Margin: ${pct(ebitdaM)}
- Operating Margin: ${pct(ebitM)}
- Net Profit Margin: ${pct(netM)}
- ROA: ${pct(roa)}
- ROE: ${pct(roe)}
- ROCE: ${pct(roce)}

Leverage:
- Debt / Equity: ${fmt(de)}x
- Debt Ratio: ${fmt(debtRatio)}x
- Interest Coverage: ${fmt(intCov)}x

Operating Efficiency:
- Inventory Days: ${fmt(invDays, 0)} days
- Receivable Days: ${fmt(recDays, 0)} days
- Payable Days: ${fmt(payDays, 0)} days
- Cash Conversion Cycle: ${fmt(ccc, 0)} days
- Asset Turnover: ${fmt(at)}x

DuPont Breakdown:
- ROE = Net Margin (${pct(netM)}) × Asset Turnover (${fmt(at)}x) × Equity Multiplier (${fmt(eqMult)}x)`;
    navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const groups: { title: string; rows: { name: string; value: string; unit: string; band: Band | null; note: string }[] }[] = [
    {
      title: 'Liquidity — can it pay tomorrow?',
      rows: [
        { name: 'Current ratio', value: fmt(current) + '×', unit: 'CA / CL', band: judge(current, 1.0, 1.33), note: 'Below 1.0 = working-capital deficit; above ~2 may idle cash.' },
        { name: 'Quick ratio', value: fmt(quick) + '×', unit: '(CA − Inventory) / CL', band: judge(quick, 0.7, 1.0), note: 'The acid test: strips stock that may not convert fast.' },
        { name: 'Cash ratio', value: fmt(cashR) + '×', unit: 'Cash / CL', band: judge(cashR, 0.15, 0.5), note: 'Immediate cover — very context-dependent (retail runs lean).' },
      ],
    },
    {
      title: 'Profitability — does it earn?',
      rows: [
        { name: 'Gross margin', value: pct(grossM), unit: '(Rev − COGS) / Rev', band: judge(grossM, 25, 35), note: 'Pricing power vs input costs — compare within industry only.' },
        { name: 'EBITDA margin', value: pct(ebitdaM), unit: 'EBITDA / Rev', band: judge(ebitdaM, 12, 20), note: 'Operating cash-ish earnings before D&A and capital structure.' },
        { name: 'Operating margin', value: pct(ebitM), unit: 'EBIT / Rev', band: judge(ebitM, 8, 15), note: 'Core operating profitability after depreciation.' },
        { name: 'Net margin', value: pct(netM), unit: 'PAT / Rev', band: judge(netM, 5, 10), note: 'The residual for shareholders per rupee of sales.' },
        { name: 'ROA', value: pct(roa), unit: 'PAT / Total assets', band: judge(roa, 5, 10), note: 'Asset productivity regardless of financing.' },
        { name: 'ROE', value: isNegEquity ? 'NM' : pct(roe), unit: 'PAT / Equity', band: isNegEquity ? 'risk' : judge(roe, 12, 20), note: isNegEquity ? 'Negative equity: company is in technical insolvency; ROE is economically distorted.' : 'Shareholder return — check DuPont below for HOW it is earned.' },
        { name: 'ROCE', value: pct(roce), unit: 'EBIT / (TA − CL)', band: judge(roce, 12, 18), note: 'Return on capital employed — vs WACC is the value creation test.' },
      ],
    },
    {
      title: 'Leverage — how is it financed?',
      rows: [
        { name: 'Debt / Equity', value: isNegEquity ? 'NM (Neg Eq)' : fmt(de) + '×', unit: 'Total debt / Equity', band: isNegEquity ? 'risk' : judge(de, 0.5, 1.0, true), note: isNegEquity ? 'Insolvent debt overhang: liabilities exceed assets.' : 'Indian corporate comfort zone ≈ 0.25–1.0×; lenders covenant here.' },
        { name: 'Debt ratio', value: fmt(debtRatio) + '×', unit: 'Debt / Total assets', band: judge(debtRatio, 0.33, 0.5, true), note: 'Share of the balance sheet funded by debt.' },
        { name: 'Interest coverage', value: isZeroInterest ? '∞ (No Debt)' : fmt(intCov) + '×', unit: 'EBIT / Interest', band: isZeroInterest ? 'good' : judge(intCov, 2.5, 4), note: 'Below ~2× distress territory; banks price credit risk off this.' },
      ],
    },
    {
      title: 'Efficiency — how fast does it turn?',
      rows: [
        { name: 'Inventory days', value: fmt(invDays, 0) + 'd', unit: 'Inv / COGS × 365', band: judge(invDays, 60, 90, true), note: 'Cash locked in stock (NWC drag in free cash flow).' },
        { name: 'Receivable days', value: fmt(recDays, 0) + 'd', unit: 'AR / Revenue × 365', band: judge(recDays, 30, 60, true), note: 'Credit given to customers — creeping up = quiet customer lending.' },
        { name: 'Payable days', value: fmt(payDays, 0) + 'd', unit: 'AP / COGS × 365', band: judge(payDays, 30, 60), note: 'Credit taken from suppliers — longer is free supplier financing (to a point).' },
        { name: 'Cash conversion cycle', value: fmt(ccc, 0) + 'd', unit: 'InvD + RecD − PayD', band: judge(ccc, 45, 90, true), note: 'Days cash stays stuck in operations; negative = the retail dream.' },
        { name: 'Asset turnover', value: fmt(at) + '×', unit: 'Revenue / Total assets', band: judge(at, 0.8, 1.5), note: 'Sales generated per rupee of assets.' },
      ],
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-8">
      <div className="text-center space-y-2">
        <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-brand bg-brand-muted border border-brand/25 rounded-full px-3 py-1">
          PGDM Finance Lab · F06
        </span>
        <h2 className="text-2xl md:text-3xl font-extrabold text-content-primary">Ratio Analyzer — 18 Ratios + DuPont</h2>
        <p className="text-sm text-content-muted max-w-xl mx-auto">
          Enter one P&L and one balance sheet — liquidity, profitability, leverage, efficiency and the DuPont
          decomposition update live. Companion to{' '}
          <Link href="/pgdm/financial-modeling-valuation/three-statement-architecture" className="text-brand hover:underline">
            Three-Statement Architecture
          </Link>{' '}
          and{' '}
          <Link href="/pgdm/financial-modeling-valuation/dcf-valuation-fcff-to-share-price" className="text-brand hover:underline">
            DCF Valuation
          </Link>.
        </p>
      </div>

      {/* Sector Presets and Export Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-border rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-content-muted mr-1">Sector Presets:</span>
          <button
            onClick={() => setF(PRESETS.default)}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-border bg-surface-raised hover:border-brand transition-colors text-content-primary"
          >
            Base Case
          </button>
          <button
            onClick={() => setF(PRESETS.itServices)}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-border bg-surface-raised hover:border-brand transition-colors text-content-primary"
          >
            IT Services (Asset-Light)
          </button>
          <button
            onClick={() => setF(PRESETS.manufacturing)}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-border bg-surface-raised hover:border-brand transition-colors text-content-primary"
          >
            Manufacturing (Capital-Intensive)
          </button>
          <button
            onClick={() => setF(PRESETS.retail)}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-border bg-surface-raised hover:border-brand transition-colors text-content-primary"
          >
            Retail / FMCG
          </button>
        </div>
        <button
          onClick={copySummary}
          className="text-xs font-bold px-4 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover transition-opacity flex items-center gap-1.5"
        >
          {copied ? '✓ Copied Report!' : '📋 Copy 18-Ratio Summary'}
        </button>
        <button
          onClick={copyShareLink}
          className="text-xs font-bold px-4 py-1.5 rounded-lg border border-border bg-surface-raised hover:border-brand transition-colors text-content-primary"
        >
          {linkCopied ? '✓ Link Copied' : '🔗 Share Link'}
        </button>
      </div>

      {r.warnings.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-4 text-sm text-amber-900 dark:text-amber-200">
          <p className="font-bold text-xs uppercase tracking-widest mb-1">Statement consistency checks</p>
          <ul className="list-disc pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 rounded-2xl border border-border bg-surface p-5">
        <p className="col-span-full text-[10px] font-bold uppercase tracking-widest text-content-muted">Profit &amp; loss (₹ cr)</p>
        <NumField label="Revenue" value={f.revenue} onChange={set('revenue')} />
        <NumField label="COGS" value={f.cogs} onChange={set('cogs')} />
        <NumField label="EBITDA" value={f.ebitda} onChange={set('ebitda')} />
        <NumField label="Depreciation" value={f.dep} onChange={set('dep')} />
        <NumField label="EBIT" value={f.ebit} onChange={set('ebit')} />
        <NumField label="Interest" value={f.interest} onChange={set('interest')} />
        <NumField label="PAT (net income)" value={f.pat} onChange={set('pat')} />
        <div className="flex items-end">
          <button
            onClick={() => setF(DEFAULTS)}
            className="w-full text-[11px] font-bold uppercase tracking-widest text-content-muted border border-border rounded-xl px-3 py-2.5 hover:border-brand/40 hover:text-brand transition-colors"
          >
            Reset inputs
          </button>
        </div>
        <p className="col-span-full text-[10px] font-bold uppercase tracking-widest text-content-muted pt-2">Balance sheet (₹ cr)</p>
        <NumField label="Cash" value={f.cash} onChange={set('cash')} />
        <NumField label="Inventory" value={f.inventory} onChange={set('inventory')} />
        <NumField label="Receivables" value={f.receivables} onChange={set('receivables')} />
        <NumField label="Current assets" value={f.currentAssets} onChange={set('currentAssets')} />
        <NumField label="Current liabilities" value={f.currentLiabilities} onChange={set('currentLiabilities')} />
        <NumField label="Payables" value={f.payables} onChange={set('payables')} />
        <NumField label="Total debt" value={f.totalDebt} onChange={set('totalDebt')} />
        <NumField label="Equity" value={f.equity} onChange={set('equity')} />
        <NumField label="Total assets" value={f.totalAssets} onChange={set('totalAssets')} />
      </div>

      {/* headline strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { k: 'ROE', v: pct(roe), s: 'DuPont: ' + pct(dupontCheck) + ' check' },
          { k: 'ROCE vs WACC', v: pct(roce), s: 'value creation if > WACC' },
          { k: 'Interest cover', v: fmt(intCov) + '×', s: 'solvency breath' },
          { k: 'Cash cycle', v: fmt(ccc, 0) + 'd', s: 'working-capital drag' },
        ].map((x) => (
          <div key={x.k} className="rounded-2xl border border-brand/25 bg-brand-muted p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-brand mb-1">{x.k}</p>
            <p className="text-2xl font-mono font-extrabold text-content-primary">{x.v}</p>
            <p className="text-[10px] text-content-muted font-mono mt-1">{x.s}</p>
          </div>
        ))}
      </div>

      {groups.map((g) => (
        <div key={g.title} className="rounded-2xl border border-border bg-surface-raised p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-content-muted mb-2">{g.title}</p>
          {g.rows.map((r) => (
            <RatioRow key={r.name} {...r} />
          ))}
        </div>
      ))}

      {/* DuPont */}
      <div className="rounded-2xl border border-violet-500/25 bg-violet-500/[0.06] p-5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-accent-violet mb-4">
          DuPont decomposition — ROE = Net margin × Asset turnover × Equity multiplier
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {[
            { l: 'Net margin', v: pct(netM) },
            { l: '× Asset turnover', v: fmt(at) + '×' },
            { l: '× Equity multiplier', v: fmt(eqMult) + '×' },
          ].map((x) => (
            <div key={x.l} className="rounded-xl border border-border bg-surface-muted px-4 py-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-content-muted">{x.l}</p>
              <p className="text-lg font-mono font-bold text-accent-violet">{x.v}</p>
            </div>
          ))}
          <div className="rounded-xl border border-brand/30 bg-brand-muted px-4 py-3">
            <p className="text-[9px] font-bold uppercase tracking-widest text-brand">= ROE</p>
            <p className="text-lg font-mono font-extrabold text-content-primary">{pct(roe)}</p>
          </div>
        </div>
        <p className="text-[11px] text-content-muted mt-4 leading-relaxed">
          Read the engine, not just the number: a high ROE from the equity multiplier (leverage) is riskier than the
          same ROE from margin or turnover. Banks and rating agencies unpack exactly this way.
        </p>
      </div>

      <p className="text-[11px] text-content-muted leading-relaxed text-center">
        Benchmarks are indicative Indian-corporate ranges — always compare within the same industry and against the
        company&apos;s own trend. Ratios describe; they do not diagnose. Cross-read with cash flows before concluding.
      </p>
    </div>
  );
}
