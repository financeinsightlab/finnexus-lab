import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { getPlanPricing, type PlanId } from '@/lib/entitlements';

interface Props {
  currentPlan: string;
  signedIn: boolean;
}

const demoHref = '/business-solutions/data-workbench?demo=1#report-results';
const primaryButton = 'inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white hover:bg-teal-800';
const secondaryButton = 'inline-flex items-center justify-center rounded-xl border border-border-subtle px-5 py-3 text-sm font-semibold hover:bg-surface-muted';

const offers: {
  id: PlanId;
  title: string;
  description: string;
  features: string[];
  note: string;
}[] = [
  {
    id: 'FREE',
    title: 'Free access',
    description: 'See the reporting workflow and explore your data before paying.',
    features: [
      'Interactive reports viewed on the website',
      'Fictional sample data and blank import templates',
      'Public research, learning, modelling and calculators',
    ],
    note: 'Try the public demo now. Official report downloads require Pro access.',
  },
  {
    id: 'PRO',
    title: 'Analyst Pro',
    description: 'For business owners and analysts who need to take their reports away.',
    features: [
      'Everything in Free',
      'Official CSV and printable Business Solutions report exports',
      'Pro-marked research, financial models and tools',
      'One calendar month of access after approval',
    ],
    note: 'Manual UPI payment and administrator verification. Access is not activated instantly.',
  },
  {
    id: 'ELITE',
    title: 'Elite Institutional',
    description: 'Available for customers who have discussed additional requirements.',
    features: [
      'Current published content access is the same as Pro',
      'Business Solutions report downloads',
      'Additional scope must be discussed separately',
    ],
    note: 'Choose Pro for the same current content access. No additional seats, API, coaching or service guarantee is included.',
  },
];

const reviewedOffers = [
  {
    title: 'Reviewed cash & profit report',
    price: '₹999',
    description: 'Discuss an analyst-reviewed cash report covering receivables, customer contribution and cash scenarios.',
    href: '/contact?service=Cash%20%26%20Profit%20Intelligence',
    productHref: '/business-solutions/cash-profit',
  },
  {
    title: 'Reviewed e-commerce profit report',
    price: '₹2,499',
    description: 'Discuss an analyst-reviewed report on SKU margins, order exceptions and settlements.',
    href: '/contact?service=E-commerce%20Profit%20Intelligence',
    productHref: '/business-solutions/ecommerce-profit',
  },
];

const comparisons = [
  ['Business reports viewed on the website', 'Included', 'Included', 'Included'],
  ['Fictional data and blank templates', 'Included', 'Included', 'Included'],
  ['Official CSV / printable business reports', 'Not included', 'Included', 'Included'],
  ['Public learning and modelling', 'Included', 'Included', 'Included'],
  ['Pro-marked research and tools', 'Not included', 'Included', 'Included'],
  ['Subscription activation', 'Not needed', 'After verification', 'After verification'],
];

export default function PricingClient({ currentPlan, signedIn }: Props) {
  return (
    <div className="bg-background py-10 text-content-primary sm:py-14">
      <div className="wrap">
        <section className="grid gap-7 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold text-brand">Simple, transparent pricing</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">
              Try your reports free. Pay when you need exports or reviewed work.
            </h2>
            <p className="mt-4 max-w-2xl text-lg text-content-muted">
              Understand cash, profit, expenses and business performance using Excel or CSV. Start with fictional sample data, then decide whether to upgrade for official downloads or request a separately scoped analyst-reviewed report.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={demoHref} className={primaryButton}>
                Try the free demo <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link href="#reviewed-reports" className={secondaryButton}>Reviewed report prices</Link>
            </div>
          </div>
          <div className="rounded-3xl border border-border-subtle bg-surface p-6 sm:p-8">
            <h3 className="text-xl font-bold">Two ways to get value</h3>
            <div className="mt-5 space-y-5">
              <div className="border-b border-border-subtle pb-5">
                <p className="text-base font-semibold">Do it yourself — ₹0 or ₹999/month</p>
                <p className="mt-2 text-sm text-content-muted">Explore reports at no charge; verified Pro unlocks official CSV and printable downloads plus Pro-marked content.</p>
              </div>
              <div>
                <p className="text-base font-semibold">Get reviewed work — from ₹999 per project</p>
                <p className="mt-2 text-sm text-content-muted">A separate quote for specific client needs. The exact deliverables, scope, timing and price are agreed before any order.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="subscriptions" className="mt-12 scroll-mt-24" aria-labelledby="subscriptions-heading">
          <h3 id="subscriptions-heading" className="text-2xl font-bold">Self-service subscriptions</h3>
          <p className="mt-2 text-content-muted">No payment is needed to try reports. Choose Pro when you need official exports.</p>
          <div className="mt-6 grid gap-5 lg:grid-cols-3">
            {offers.map((plan) => {
              const price = getPlanPricing(plan.id);
              const isCurrent = signedIn && currentPlan === plan.id;
              const href = plan.id === 'FREE' ? demoHref : isCurrent ? '/business-solutions/dashboard' : price.href;
              const cta = plan.id === 'FREE' ? 'Try the free demo' : isCurrent ? 'Open your workspace' : plan.id === 'PRO' ? 'Review Pro checkout' : price.cta;
              return (
                <article key={plan.id} className={`flex flex-col rounded-3xl border bg-surface p-6 sm:p-7 ${plan.id === 'PRO' ? 'border-teal-500 ring-1 ring-teal-500' : 'border-border-subtle'}`}>
                  <p className="text-sm font-semibold text-brand">
                    {plan.id === 'PRO' ? 'Recommended for exports' : plan.id === 'FREE' ? 'Start here' : 'Scope review'}
                  </p>
                  <h4 className="mt-3 text-2xl font-bold">{plan.title}</h4>
                  <p className="mt-4 text-4xl font-bold tabular-nums">
                    {price.price}<span className="text-sm font-normal text-content-muted">{price.period}</span>
                  </p>
                  {isCurrent && <p className="mt-2 text-sm font-semibold text-brand">Your current plan</p>}
                  <p className="mt-3 text-sm text-content-muted">{plan.description}</p>
                  <ul className="mt-6 space-y-3 text-sm">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <CheckCircle2 size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-brand" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-6">
                    <p className="rounded-xl bg-surface-muted p-3 text-sm text-content-muted">{plan.note}</p>
                    <Link href={href} className={`mt-4 w-full ${plan.id === 'PRO' ? primaryButton : secondaryButton}`}>{cta}</Link>
                    {plan.id === 'FREE' && (
                      <Link href={signedIn ? '/business-solutions/dashboard' : price.href} className="mt-3 block text-center text-sm font-semibold text-brand underline underline-offset-4">
                        {signedIn ? 'Open your workspace' : 'Create an account / sign in'}
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section id="reviewed-reports" className="mt-12 scroll-mt-24 rounded-3xl border border-border-subtle bg-surface p-6 sm:p-8" aria-labelledby="reviewed-heading">
          <h3 id="reviewed-heading" className="text-2xl font-bold">One-off, analyst-reviewed reports</h3>
          <p className="mt-2 text-content-muted">For customers who want assistance interpreting their own data. These projects are separate from subscriptions; listed prices are indicative starting points, not automatic orders.</p>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {reviewedOffers.map((offer) => (
              <article key={offer.title} className="flex flex-col rounded-2xl border border-border-subtle bg-background p-5">
                <h4 className="text-xl font-bold">{offer.title}</h4>
                <p className="mt-3 text-3xl font-bold">{offer.price}<span className="text-sm font-normal text-content-muted"> starting price</span></p>
                <p className="mt-3 text-sm text-content-muted">{offer.description}</p>
                <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
                  <Link href={offer.href} className={primaryButton}>Request a quote</Link>
                  <Link href={offer.productHref} className="text-sm font-semibold text-brand underline underline-offset-4">View report tool</Link>
                </div>
              </article>
            ))}
          </div>
          <p className="mt-5 text-sm text-content-muted">We confirm the data required, deliverables, turnaround and final fee in writing before you pay.</p>
        </section>

        <section className="mt-12 rounded-3xl border border-border-subtle bg-surface p-6 sm:p-8">
          <h3 className="text-2xl font-bold">Compare access</h3>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[540px] text-sm">
              <caption className="sr-only">Comparison of Free, Pro and Elite access</caption>
              <thead>
                <tr>
                  {['Feature', 'Free', 'Pro', 'Elite'].map((heading) => (
                    <th scope="col" className="bg-surface-muted p-3 text-left" key={heading}>{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparisons.map(([feature, ...values]) => (
                  <tr key={feature}>
                    <th scope="row" className="border-t border-border-subtle p-3 text-left font-medium">{feature}</th>
                    {values.map((value, index) => <td key={index} className="border-t border-border-subtle p-3">{value}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm text-content-muted">Subscription price and eligibility are checked against your current account entitlement. Paid access lasts one calendar month after manual approval.</p>
        </section>

        <section className="mt-10 rounded-3xl border border-border-subtle bg-brand-muted p-6 sm:p-8">
          <h3 className="text-xl font-bold">Need a team or enterprise solution?</h3>
          <p className="mt-2 text-content-muted">Tell us the reporting requirements, team size and data sources. We will confirm availability and scope separately; self-service seats, API, SSO or service guarantees are not included in these published plans.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link className={primaryButton} href="/contact?service=Enterprise%20%2F%20Team%20Plan">Ask about team / enterprise</Link>
            <Link className={secondaryButton} href="/business-solutions">All business products</Link>
          </div>
        </section>

        <section className="mt-10" aria-labelledby="pricing-faq">
          <h3 id="pricing-faq" className="text-2xl font-bold">Frequently asked questions</h3>
          <div className="mt-4 space-y-3">
            <details className="rounded-2xl border border-border-subtle bg-surface p-5">
              <summary className="cursor-pointer font-semibold">How do I activate Pro or Elite?</summary>
              <p className="mt-2 text-sm text-content-muted">Follow checkout instructions and submit the UPI transaction reference. Payment is manually reviewed; access only begins after approval. Review the terms before paying.</p>
            </details>
            <details className="rounded-2xl border border-border-subtle bg-surface p-5">
              <summary className="cursor-pointer font-semibold">Can I try business reports free?</summary>
              <p className="mt-2 text-sm text-content-muted">Yes. Use the <Link href={demoHref} className="font-semibold text-brand underline">working demo</Link> with fictional data, or use available report views and blank input templates. Official exports require approved Pro or above.</p>
            </details>
            <details className="rounded-2xl border border-border-subtle bg-surface p-5">
              <summary className="cursor-pointer font-semibold">Where is my financial data stored?</summary>
              <p className="mt-2 text-sm text-content-muted">Excel and CSV analysis ordinarily runs in your browser. If an authorised workspace owner or administrator explicitly saves a private dataset, the selected file or prepared data and metadata are stored securely with encrypted file contents and access restricted to permitted workspace members. Saved data can be managed and deleted by authorised users. Read our <Link href="/privacy" className="font-semibold text-brand underline">Privacy Policy</Link> for the details.</p>
            </details>
            <details className="rounded-2xl border border-border-subtle bg-surface p-5">
              <summary className="cursor-pointer font-semibold">Does Google Sheets sync automatically?</summary>
              <p className="mt-2 text-sm text-content-muted">Google Sheets read-only access is limited to the invited pilot while review is pending. A user must explicitly connect and import permitted Sheets data; continuous automatic sync and scheduled refresh are not currently offered. You can import Excel or CSV without a Google connection.</p>
            </details>
            <details className="rounded-2xl border border-border-subtle bg-surface p-5">
              <summary className="cursor-pointer font-semibold">What about research and learning tools?</summary>
              <p className="mt-2 text-sm text-content-muted">Public <Link href="/study" className="font-semibold text-brand underline">learning</Link>, <Link href="/research" className="font-semibold text-brand underline">research</Link> and calculators remain available. Pro-marked content requires active paid access.</p>
            </details>
          </div>
        </section>
      </div>
    </div>
  );
}
