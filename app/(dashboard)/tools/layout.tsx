import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { absolute: 'Financial Modelling & Analytics Tools | Kunwar Analytics' },
  description: 'Compare project cash flows, value companies and explore free and Pro tools for WACC, financial statements, market sizing and portfolio risk.',
  alternates: { canonical: '/tools' },
  openGraph: {
      images: ['/og/default.png'],
    title: 'Financial & Analytics Calculators — Kunwar Analytics',
    description:
      'Explore financial modelling, DCF, WACC, ratios, portfolio risk and project appraisal tools.',
    url: 'https://kunwaranalytics.in/tools',
  },
};

export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
