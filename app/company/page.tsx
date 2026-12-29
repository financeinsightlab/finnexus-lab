import type { Metadata } from 'next';
import CompanySearchClient from './CompanySearchClient';
import ToolsSubNav from '@/components/hub-navigation/ToolsSubNav';

export const metadata: Metadata = {
  title: 'Indian Company Financial Analysis & Valuation',
  description: 'Explore Indian company financial analysis, financial ratios, DCF valuation and peer-comparison methods. Financial data and AI outputs depend on verified source availability.',
  alternates: { canonical: '/company' },
  openGraph: {
    title: 'Indian Company Financial Analysis & Valuation — Kunwar Analytics',
    description: 'Learn company financial analysis, financial ratios, discounted cash flow and comparable-company valuation. Verify data availability and assumptions.',
    url: 'https://kunwaranalytics.in/company',
    type: 'website',
  },
};

export default function CompanySearchPage() {
  return (
    <>
      <ToolsSubNav
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Tools', href: '/tools' },
          { label: 'Company Intelligence', href: '/company' },
        ]}
        title="Indian Company Financial Analysis & Valuation"
        subtitle="Explore financial statements, ratios and valuation methods. Company-specific data and AI analysis depend on verified observations."
        badge="COMPANY INTELLIGENCE"
      />
      <CompanySearchClient />
    </>
  );
}
