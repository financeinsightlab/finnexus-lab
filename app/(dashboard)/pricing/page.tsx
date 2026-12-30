import type { Metadata } from 'next';
import { auth } from '@/auth';
import { resolvePlan } from '@/lib/entitlements';
import PricingClient from '@/components/pricing/PricingClient';
import CompanySubNav from '@/components/hub-navigation/CompanySubNav';

export const metadata: Metadata = {
  title: { absolute: 'Business reporting prices & plans | Kunwar Analytics' },
  description:
    'Try business report demos free, upgrade to official CSV and printable exports from ₹999/month, or request a separately scoped reviewed report.',
  alternates: { canonical: '/pricing' },
  openGraph: {
    title: 'Pricing & Plans — Kunwar Analytics',
    description:
      'Explore financial models, learning resources, and connected business reports. Pro starts at ₹999/month after manual payment verification.',
    url: 'https://kunwaranalytics.in/pricing',
    type: 'website',
  },
};

export default async function PricingPage() {
  const session = await auth().catch(() => null);
  const currentPlan = resolvePlan(session?.user as Parameters<typeof resolvePlan>[0]);

  return (
    <>
      <CompanySubNav
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Business', href: '/business-solutions' },
          { label: 'Pricing Plans', href: '/pricing' },
        ]}
        title="Business Reporting & Pricing"
        subtitle="Try business reports free, upgrade for exports, or request a reviewed report."
        badge="CLEAR PRICING"
      />
      <PricingClient currentPlan={currentPlan} signedIn={Boolean(session?.user)} />
    </>
  );
}
