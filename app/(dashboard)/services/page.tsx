import { Metadata } from 'next';
import Link from 'next/link';
import CardImageBanner from '@/components/ui/CardImageBanner';
import HeroBackground from '@/components/ui/HeroBackground';
import PromotionSlot from '@/components/promotions/PromotionSlot';
import CompanySubNav from '@/components/hub-navigation/CompanySubNav';

interface EnquiryTopic {
  icon: string;
  title: string;
  description: string;
  contactTopic: string;
  color: string;
  accent: string;
}

const ENQUIRY_TOPICS: EnquiryTopic[] = [
  {
    icon: '📋',
    title: 'Market Research',
    description: 'Ask about the possibility of a scoped research project around a defined market or sector question.',
    contactTopic: 'Research Inquiry',
    color: 'bg-info-muted border-info/30',
    accent: 'text-info',
  },
  {
    icon: '📐',
    title: 'Financial Modelling',
    description: 'Ask whether a modelling or valuation question could be considered for a future engagement.',
    contactTopic: 'Financial Modelling',
    color: 'bg-brand-muted border-brand/30',
    accent: 'text-brand',
  },
  {
    icon: '🔍',
    title: 'Competitive Analysis',
    description: 'Discuss whether a bounded comparison or competitor-research question may be suitable.',
    contactTopic: 'Research Inquiry',
    color: 'bg-warning-muted border-warning/30',
    accent: 'text-warning',
  },
  {
    icon: '📊',
    title: 'Data & Dashboards',
    description: 'Ask about a specific analytics or dashboard question; data, scope, and feasibility need separate review.',
    contactTopic: 'Data Analytics Project',
    color: 'bg-accent-violet-muted border-accent-violet/30',
    accent: 'text-accent-violet',
  },
  {
    icon: '🧠',
    title: 'Strategy Research',
    description: 'Enquire about research related to a defined business question; this is not a promise of advisory work.',
    contactTopic: 'Research Inquiry',
    color: 'bg-success-muted border-success/30',
    accent: 'text-success',
  },
];

export const metadata: Metadata = {
  alternates: { canonical: '/services' },
  title: 'Research & Analytics Enquiries',
  description: 'Enquire about potential research, financial modelling, and analytics work. Availability and scope are confirmed separately.',
};

export default function ServicesPage() {
  return (
    <div className="min-h-screen">
      <CompanySubNav
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Company', href: '/about' },
          { label: 'Services', href: '/services' },
        ]}
        title="Advisory & Financial Modelling Services"
        subtitle="Specialized corporate engagements across financial valuation, market entry, and quantitative data intelligence."
        badge="SERVICES"
      />
      <header className="relative overflow-hidden bg-brand-navy py-20">
        <HeroBackground />
        <div className="wrap relative z-10">
          <p className="section-label text-teal-300 mb-5">Enquiries</p>
          <h1 className="text-4xl md:text-5xl font-bold text-white leading-tight mb-6">
            Research & Analytics Enquiries
          </h1>
          <p className="text-xl text-white/80 max-w-2xl">
            The topics below are prompts for an initial enquiry, not a catalogue of confirmed services. Listing a topic does not confirm availability, capability, or acceptance of work.
          </p>
        </div>
      </header>

      <section className="wrap py-20">
        <div className="mb-10 rounded-2xl border border-warning/30 bg-warning-muted p-6 text-sm leading-relaxed text-content-primary">
          Any potential engagement would require separate written agreement on scope, deliverables, fees, timing, and terms before work begins. Submitting an enquiry is not a booking or service-level commitment.
        </div>

        <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
          {ENQUIRY_TOPICS.map((topic) => (
            <div
              key={topic.title}
              className="bg-surface rounded-2xl border border-border-subtle overflow-hidden hover:shadow-xl transition-all duration-300 flex flex-col group"
            >
              <div className="relative h-40 w-full border-b border-gray-200">
                <CardImageBanner
                  src={
                    topic.title === 'Market Research' ? '/card-market-sizing.png' :
                    topic.title === 'Financial Modelling' ? '/card-dcf-model.png' :
                    topic.title === 'Competitive Analysis' ? '/cards/card-porters-five-forces.svg' :
                    topic.title === 'Data & Dashboards' ? '/cards/card-ratio-analyzer.svg' :
                    topic.title === 'Strategy Research' ? '/cards/card-cca-valuation.svg' :
                    '/cards/card-default-fallback.svg'
                  }
                  alt={topic.title}
                  icon={topic.icon}
                  gradientFrom="from-slate-900"
                  gradientTo="to-slate-800"
                />
              </div>

              <div className={`p-8 flex-1 flex flex-col ${topic.color}`}>
                <span className="text-4xl mb-6" aria-hidden="true">{topic.icon}</span>
                <h2 className={`text-xl font-bold mb-3 ${topic.accent}`}>
                  {topic.title}
                </h2>
                <p className="text-sm text-brand-slate mb-8 flex-1">{topic.description}</p>
                <div className="mt-auto pt-6 border-t border-border-subtle text-center">
                  <Link
                    href={`/contact?service=${encodeURIComponent(topic.contactTopic)}`}
                    className={`inline-block font-semibold ${topic.accent} hover:opacity-70 transition-opacity`}
                  >
                    Enquire about this topic →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-surface-muted py-20">
        <div className="wrap max-w-3xl text-center">
          <h2 className="text-3xl font-bold text-brand-navy mb-6">How an enquiry works</h2>
          <p className="text-brand-slate leading-relaxed">
            Share the question you would like to explore. Any response, feasibility review, or next step depends on current capacity and a separate discussion. No price, delivery date, deliverable, or engagement is confirmed by this page or by submitting the form.
          </p>
        </div>
      </section>

      <section className="bg-brand-navy py-20">
        <div className="wrap text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
            Have a Research Question?
          </h2>
          <p className="text-xl text-white/80 mb-8 max-w-2xl mx-auto">
            Send an enquiry to ask about current availability. Response timing is not guaranteed.
          </p>
          <Link href="/contact?service=Other" className="btn bg-teal-800 !text-white hover:bg-teal-900 text-lg px-8 py-3">
            Submit an Enquiry →
          </Link>
          {/* Promotion slot: CTA_SECTION */}
          <div className="pt-10">
            <PromotionSlot slot="CTA_SECTION" path="/services" />
          </div>
        </div>
      </section>
      <PromotionSlot slot="FOOTER" path="/services" />
    </div>
  );
}
