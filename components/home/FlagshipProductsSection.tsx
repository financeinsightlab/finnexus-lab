import Link from 'next/link'
import { ArrowUpRight, Building2, BriefcaseBusiness, ChartSpline, PanelsTopLeft } from 'lucide-react'

const workspaces = [
  { icon: Building2, title: 'Company analysis', href: '/company', detail: 'Explore Indian equities, financial ratios and company valuations.', action: 'Find a company' },
  { icon: ChartSpline, title: 'Financial modelling', href: '/tools/financial-modelling', detail: 'Test cash flows and compare project returns across three scenarios.', action: 'Build a model' },
  { icon: PanelsTopLeft, title: 'Startup financials', href: '/startup-financials', detail: 'Estimate monthly cash needs, funding runway and unit economics.', action: 'Plan a forecast' },
  { icon: BriefcaseBusiness, title: 'Interview practice', href: '/placement-day-war-room', detail: 'Practise technical questions and prepare for finance interviews.', action: 'Start practising' },
]

export default function FlagshipProductsSection() {
  return (
    <section className="bg-background border-y border-border py-12 sm:py-16" aria-labelledby="home-workspaces">
      <div className="max-w-[1280px] w-[91%] mx-auto">
        <div className="flex items-center justify-between gap-3 mb-6 flex-wrap">
          <h2 id="home-workspaces" className="text-3xl md:text-4xl font-semibold text-foreground tracking-tight">What would you like to do?</h2>
          <Link href="/pricing" prefetch={false} className="text-sm text-teal-800 dark:text-teal-200 hover:underline">Compare plans →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {workspaces.map(({ icon: Icon, title, href, detail, action }) => (
            <Link href={href} key={href} prefetch={false}
              className="flex flex-col bg-card rounded-2xl border border-border p-6 hover:border-teal-500 transition-colors">
              <Icon size={25} className="text-teal-700 dark:text-teal-300 mb-5" aria-hidden />
              <h3 className="text-lg text-foreground font-semibold tracking-tight">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed mb-6">{detail}</p>
              <span className="mt-auto flex items-center gap-1.5 text-sm font-semibold text-teal-800 dark:text-teal-200">
                {action}<ArrowUpRight size={16} aria-hidden />
              </span>
            </Link>
          ))}
        </div>
        <nav aria-label="Company shortcuts" className="mt-5 flex flex-wrap gap-x-5 gap-y-2 items-center text-sm text-muted-foreground">
          <span>Company shortcuts</span>
          {['RELIANCE', 'TCS', 'HDFCBANK', 'INFY'].map(sym => (
            <Link href={`/company/${sym}`} prefetch={false} key={sym} className="font-mono text-teal-800 dark:text-teal-200 hover:underline">{sym}</Link>
          ))}
        </nav>
      </div>
    </section>
  )
}
