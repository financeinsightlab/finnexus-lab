import Link from 'next/link';
import {
  Building2,
  Shield,
  Globe,
  Mail,
  Share2,
  MessageCircle,
  Video,
  ChevronDown,
  CheckCircle,
} from 'lucide-react';
import { NAV_CLUSTERS } from '@/lib/navigation';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  const enquiryTopics = [
    { name: 'Research enquiries', href: '/services#research' },
    { name: 'Financial modelling enquiries', href: '/services#modeling' },
    { name: 'Data and market questions', href: '/services#data' },
    { name: 'Organization access', href: '/enterprise' },
  ];

  const transparencyTopics = [
    { name: 'Public Prediction Ledger', href: '/predictions/ledger' },
    { name: 'Data Freshness SLAs', href: '/data-freshness' },
    { name: 'Platform Status', href: '/status' },
    { name: 'Financial Terms Glossary', href: '/finance-terms' },
  ];

  const exploreClusters = NAV_CLUSTERS;
  const policies = [
    { name: 'Privacy information', href: '/privacy' },
    { name: 'Terms of Use', href: '/terms' },
    { name: 'Cookie information', href: '/cookies' },
    { name: 'Privacy rights', href: '/gdpr' },
    { name: 'Security information', href: '/security' },
    { name: 'Editorial & ethics', href: '/ethics' },
  ];
  const currentAvailability = [
    'Pro and Elite are the only self-service paid plans',
    'Manual UPI payment with administrator review',
    'Approval grants one calendar month of access',
    'No card billing or automatic renewal',
  ];

  return (
    <footer className="relative overflow-hidden border-t border-border-subtle bg-surface-muted text-content-primary">
      <div className="absolute inset-0 cinema-grid opacity-20" />
      <div className="absolute inset-0 cinema-mesh opacity-30" />
      <div className="absolute inset-0 cinema-noise" />
      <div className="absolute left-1/4 top-0 h-96 w-96 rounded-full bg-cinema-glow-blue/10 blur-[120px]" />
      <div className="absolute bottom-0 right-1/4 h-96 w-96 rounded-full bg-cinema-violet/10 blur-[120px]" />

      <div className="relative z-10">
        <div className="border-y border-border-subtle bg-gradient-to-r from-cinema-glow-blue/10 to-cinema-violet/10">
          <div className="wrap flex flex-col items-center justify-between gap-3 py-5 text-center md:flex-row md:text-left">
            <span className="text-sm font-semibold">Business intelligence, research, and learning</span>
            <span className="text-xs text-content-secondary">Paid access is manually reviewed; see current terms before paying.</span>
          </div>
        </div>

        <div className="wrap py-10 md:py-12">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <div className="space-y-6">
                <>
                  <div className="flex items-center space-x-2">
                    <Building2 className="h-8 w-8 text-brand-teal" />
                    <div>
                      <Link href="/" className="flex items-center space-x-1 text-2xl font-bold">
                        <span className="text-brand-teal">Kunwar</span>
                        <span className="text-brand-gold">Analytics</span>
                      </Link>
                      <p className="mt-1 text-xs uppercase tracking-widest text-content-muted">FINANCIAL &amp; BUSINESS INTELLIGENCE</p>
                    </div>
                  </div>
                </>

                <p className="leading-relaxed text-content-secondary">
                  Business analytics, financial modelling, public research, market insights and learning tools in one place. Site content is general information, not personalized
                  investment advice.
                </p>

                <div className="space-y-3">
                  {[
                    'Public research and educational content',
                    'Prediction outcomes shown without fabricated probability scores',
                    'UPI payment references reviewed by an administrator',
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-2">
                      <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-teal" />
                      <span className="text-sm text-content-secondary">{item}</span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-border pt-6">
                  <h4 className="mb-4 text-sm font-semibold">CONTACT</h4>
                  <div className="flex items-center gap-4">
                    <a href="https://linkedin.com/company/kunwaranalytics" target="_blank" rel="noopener noreferrer" className="rounded-lg bg-surface-raised p-2 transition-colors hover:bg-accent" aria-label="LinkedIn">
                      <Share2 className="h-5 w-5" />
                    </a>
                    <a href="https://twitter.com/kunwaranalytics" target="_blank" rel="noopener noreferrer" className="rounded-lg bg-surface-raised p-2 transition-colors hover:bg-accent" aria-label="Twitter">
                      <MessageCircle className="h-5 w-5" />
                    </a>
                    <a href="https://youtube.com/@kunwaranalytics" target="_blank" rel="noopener noreferrer" className="rounded-lg bg-surface-raised p-2 transition-colors hover:bg-accent" aria-label="YouTube">
                      <Video className="h-5 w-5" />
                    </a>
                    <a href="mailto:kunwaranalytics@gmail.com" className="rounded-lg bg-surface-raised p-2 transition-colors hover:bg-accent" aria-label="Email">
                      <Mail className="h-5 w-5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-8">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FooterGroup title="Business & enquiries" icon={<Building2 className="h-4 w-4" />}>
                  <FooterLinks items={enquiryTopics} />
                </FooterGroup>
                {exploreClusters.map((cluster) => (
                  <FooterGroup key={cluster.id} title={cluster.label} icon={<span aria-hidden="true">{cluster.icon}</span>}>
                    <FooterLinks items={cluster.items.map((item) => ({ name: item.label, href: item.href }))} />
                  </FooterGroup>
                ))}
                <FooterGroup title="Trust & transparency" icon={<Shield className="h-4 w-4" />}>
                  <FooterLinks items={transparencyTopics} />
                </FooterGroup>
                <FooterGroup title="Policies" icon={<Shield className="h-4 w-4" />}>
                  <FooterLinks items={policies} />
                </FooterGroup>
                <FooterGroup title="Paid access & payment" icon={<CheckCircle className="h-4 w-4" />}>
                  <ul className="space-y-2 text-sm text-content-secondary">
                    {currentAvailability.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                </FooterGroup>
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-border pt-6">
            <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
              <div className="text-sm text-content-muted">© {currentYear} Kunwar Analytics. For enquiries: <a className="underline hover:text-content-primary" href="mailto:kunwaranalytics@gmail.com">kunwaranalytics@gmail.com</a></div>
              <div className="flex items-center gap-2 text-xs text-content-muted">
                <Globe className="h-4 w-4" />
                <span>Public pages and availability details may change; refer to the linked policies and plan pages.</span>
              </div>
            </div>
            <p className="mt-4 text-xs italic text-content-muted">
              Research, forecasts, and tools are informational and educational. They are not individualized financial advice, and no outcome is guaranteed.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterGroup({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <details className="group self-start rounded-xl border border-border-subtle bg-surface/70">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-content-primary [&::-webkit-details-marker]:hidden">
        <span className="shrink-0 text-brand">{icon}</span>
        <span className="min-w-0 flex-1">{title}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-content-muted transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t border-border-subtle px-4 py-3">{children}</div>
    </details>
  );
}
function FooterLinks({ items }: { items: { name: string; href: string }[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.href}>
          <Link href={item.href} prefetch={false} className="block rounded text-sm leading-relaxed text-content-secondary hover:text-brand hover:underline">{item.name}</Link>
        </li>
      ))}
    </ul>
  );
}
