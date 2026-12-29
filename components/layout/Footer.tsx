import Link from 'next/link';
import {
  Building2,
  Globe,
  Mail,
  Share2,
  MessageCircle,
  Video,
} from 'lucide-react';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  const groups = [
    {
      title: 'Business & tools',
      items: [
        { name: 'Business Solutions', href: '/business-solutions' },
        { name: 'Business Dashboard', href: '/business-solutions/dashboard' },
        { name: 'Connected Data Workbench', href: '/business-solutions/data-workbench' },
        { name: 'Financial modelling', href: '/tools/financial-modelling' },
        { name: 'All tools', href: '/tools' },
      ],
    },
    {
      title: 'Explore',
      items: [
        { name: 'Research & reports', href: '/research' },
        { name: 'Market terminal', href: '/markets' },
        { name: 'Company intelligence', href: '/company' },
        { name: 'Learning dashboard', href: '/learning-dashboard' },
        { name: 'Data Lab', href: '/data-lab' },
        { name: 'Public Prediction Ledger', href: '/predictions/ledger' },
        { name: 'Data Freshness', href: '/data-freshness' },
      ],
    },
    {
      title: 'Company',
      items: [
        { name: 'About Kunwar Analytics', href: '/about' },
        { name: 'Services', href: '/services' },
        { name: 'Enterprise', href: '/enterprise' },
        { name: 'Pricing', href: '/pricing' },
        { name: 'Contact', href: '/contact' },
        { name: 'Platform status', href: '/status' },
      ],
    },
    {
      title: 'Policies',
      items: [
        { name: 'Privacy Policy', href: '/privacy' },
        { name: 'Terms of Use', href: '/terms' },
        { name: 'Cookie information', href: '/cookies' },
        { name: 'Privacy rights', href: '/gdpr' },
        { name: 'Security information', href: '/security' },
        { name: 'Editorial & ethics', href: '/ethics' },
      ],
    },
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

                <p className="text-sm text-content-secondary">
                  Pro and Elite paid access is activated after manual UPI review. No automatic renewal.
                </p>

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
              <nav aria-label="Footer navigation" className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
                {groups.map((group) => (
                  <FooterGroup key={group.title} title={group.title}>
                    <FooterLinks items={group.items} />
                  </FooterGroup>
                ))}
              </nav>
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

function FooterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0">
      <h2 className="mb-3 text-sm font-semibold text-content-primary">{title}</h2>
      {children}
    </section>
  );
}
function FooterLinks({ items }: { items: { name: string; href: string }[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.href}>
          <Link href={item.href} prefetch={false} className="block rounded py-0.5 text-sm leading-relaxed text-content-secondary hover:text-brand hover:underline">{item.name}</Link>
        </li>
      ))}
    </ul>
  );
}
