import { homeDisplay, trackerSlug } from '@/lib/homepage-display';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import SectionHeader from '@/components/ui/SectionHeader';
import ContentFaq from '@/components/content/ContentFaq';
import RelatedContentSection from '@/components/content/RelatedContentSection';
import FinanceTermsCarousel from '@/components/finance-terms/FinanceTermsCarousel';
import { getFeaturedFinanceTerms } from '@/lib/finance-terms';

export const metadata: Metadata = {
  title: { absolute: 'Learning & Research Library | Kunwar Analytics' },
  description:
    'Explore business analytics dashboards, Excel and CSV reporting, financial modelling calculators, market research and structured finance and analytics courses.',
  alternates: { canonical: '/resources' },
  openGraph: {
    title: 'Kunwar Analytics — Financial Intelligence Platform',
    description:
      'Explore business analytics dashboards, Excel and CSV reporting, financial modelling calculators, market research and structured finance and analytics courses.',
    url: 'https://kunwaranalytics.in/resources',
    type: 'website',
  },
};

import ResearchGrid from '@/components/research/ResearchGrid';
import InsightGrid from '@/components/insights/InsightGrid';
import NewsletterForm from '@/components/NewsletterForm';
import ScrollReveal from '@/components/ui/ScrollReveal';
import GlassCard3D from '@/components/ui/GlassCard3D';
import MagneticButton3D from '@/components/ui/MagneticButton3D';
import AnimatedCounter from '@/components/ui/AnimatedCounter';
import RevealText from '@/components/ui/RevealText';
import CinematicHero, { CinematicHeroStats } from '@/components/home/CinematicHero';
import PlatformJourneys from '@/components/home/PlatformJourneys';
import { getFeaturedResearch, getFeaturedInsights } from '@/lib/content';
import type { ResearchPost, InsightPost } from '@/types';
import { GlobalForecastingTicker } from '@/components/ui/GlobalForecastingTicker';
import CoursesSection from '@/components/study/CoursesSection';
import SectorVideo from '@/components/tracker/SectorVideo';
import HomeDataLabSection from '@/components/data-lab/HomeDataLabSection';
import PromotionSlot from '@/components/promotions/PromotionSlot';
import FlagshipProductsSection from '@/components/home/FlagshipProductsSection';

async function getHomePagePosts() {
  // Try to get DB-driven featured selections first; fall back to static
  // content when the database is unreachable (e.g. local dev without a DB).
  try {
    // Import only inside the guarded path so static content remains renderable without a database client.
    const { prisma } = await import('@/lib/prisma');
    // Read only the fields used to render public cards.
    const [featured, items, hidden] = await Promise.all([
      prisma.featuredContent.findMany({ where: { section: { in: ['RESEARCH', 'INSIGHTS'] } }, orderBy: { order: 'asc' } }),
      prisma.homePageItem.findMany({
        where: { section: { in: ['HERO_STATS', 'TRACKERS'] } },
        select: { section: true, title: true, subtitle: true, icon: true, link: true, enabled: true },
        orderBy: { order: 'asc' },
      }),
      prisma.homePageConfig.findMany({ where: { enabled: false }, select: { section: true } }),
    ]);
    const dbResearch = featured.filter(row => row.section === 'RESEARCH');
    const dbInsights = featured.filter(row => row.section === 'INSIGHTS');
    const posts = featured.length ? await prisma.post.findMany({
      where: { id: { in: featured.map(row => row.contentId) }, published: true },
      select: { id: true, title: true, slug: true, excerpt: true, publishedAt: true, tags: true, featuredImage: true },
    }) : [];
    const idToPost = Object.fromEntries(posts.map(post => [post.id, post]));

    let research: ResearchPost[];
    let insights: InsightPost[];

    if (dbResearch.length > 0) {
      research = dbResearch
        .map(r => idToPost[r.contentId])
        .filter(Boolean)
        .map(p => ({
          slug: p.slug, title: p.title, date: p.publishedAt?.toISOString() ?? new Date().toISOString(),
          sector: 'General', tags: p.tags, summary: p.excerpt ?? '', pageCount: 0,
          author: 'Kunwar Analytics', featured: true,
          coverImage: p.featuredImage || undefined,
        }));
    } else {
      research = getFeaturedResearch(3);
    }

    if (dbInsights.length > 0) {
      insights = dbInsights
        .map(r => idToPost[r.contentId])
        .filter(Boolean)
        .map(p => ({
          slug: p.slug, title: p.title, date: p.publishedAt?.toISOString() ?? new Date().toISOString(),
          category: 'Sector Analysis' as InsightPost['category'],
          readingTime: 5, thesis: p.excerpt ?? '', author: 'Kunwar Analytics', featured: true,
          coverImage: p.featuredImage || undefined,
        }));
    } else {
      insights = getFeaturedInsights(3);
    }

    return { research, insights, ...homeDisplay(items, hidden) };
  } catch {
    return {
      research: getFeaturedResearch(3),
      insights: getFeaturedInsights(3),
      ...homeDisplay([], []),
    };
  }
}

type HomePosts = ReturnType<typeof getHomePagePosts>;

// Render the public introduction and required policy links in the initial
// response, even on cold starts or when optional database content is slow.
export default function ResourcesPage() {
  const posts = getHomePagePosts();
  const terms = getFeaturedFinanceTerms(24).catch(() => []);
  return (
    <>
      {/* ===== CINEMATIC HERO ===== */}
      <CinematicHero statsContent={<Suspense fallback={null}><ConfiguredHeroStats posts={posts} /></Suspense>} />
      {/* Promotion slot: HOME_HERO (collapses when nothing is scheduled) */}
      <Suspense fallback={null}><PromotionSlot slot="HOME_HERO" path="/resources" /></Suspense>
      <PlatformJourneys />
      <section className="border-b border-border-subtle bg-background py-10 sm:py-12" aria-labelledby="google-data-title">
        <div className="wrap">
          <div className="rounded-2xl border border-border-subtle bg-surface p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">Connected business data</p>
            <h2 id="google-data-title" className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">How Kunwar Analytics uses Google data</h2>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-content-secondary">
              Kunwar Analytics helps businesses analyse revenue, expenses, cash flow, profitability and receivables. Google Sign-In is optional and uses your basic Google account identity to let you securely access your workspace.
            </p>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-content-secondary">
              The optional Google Sheets connector is currently limited to invited, verified pilot accounts. With your permission, it reads values from the spreadsheet and worksheet you choose to build your requested reports and comparisons. It cannot edit your sheets or continuously sync them. Imported data is not permanently stored unless you explicitly choose to save an authorised private dataset; you can disconnect the connector or delete saved versions.
            </p>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-content-secondary">
              Google Sheets data is used only for these requested features, not sold, used for advertising, or used to train AI models. Excel and CSV import remain available without connecting Google Sheets.
            </p>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3">
              <Link href="/business-solutions/data-workbench" prefetch={false} className="font-semibold text-brand hover:underline">Explore the Data Workbench</Link>
              <Link href="/privacy" prefetch={false} className="font-semibold text-brand hover:underline">Privacy Policy</Link>
              <Link href="/terms" prefetch={false} className="font-semibold text-brand hover:underline">Terms of Use</Link>
            </div>
          </div>
        </div>
      </section>
      <Suspense fallback={<p className="wrap py-8 text-sm text-content-secondary" role="status">Loading additional research and tools…</p>}>
        <HomePageContent posts={posts} terms={terms} />
      </Suspense>
    </>
  );
}

async function ConfiguredHeroStats({ posts }: { posts: HomePosts }) {
  const { heroStats } = await posts;
  return <CinematicHeroStats stats={heroStats} />;
}

async function HomePageContent({ posts, terms }: { posts: HomePosts; terms: ReturnType<typeof getFeaturedFinanceTerms> }) {
  const [{ research, insights, trackers, disabled }, featuredTerms] = await Promise.all([posts, terms]);

  const pillars = [
    { icon: '📊', title: 'Research Intelligence', desc: 'Deep-dive reports on market trends, competitive analysis, and strategic positioning.', href: '/research', glow: 'blue' as const, image: '/images/pillars/research-intelligence-v2.jpg' },
    { icon: '📈', title: 'Financial Modelling', desc: 'Compare project cash flows, NPV and payback across three scenarios.', href: '/tools/financial-modelling', glow: 'cyan' as const, image: '/images/pillars/data-analytics-v2.jpg' },
    { icon: '🧠', title: 'Strategic Insights', desc: 'Expert commentary on sector developments and investment opportunities.', href: '/insights', glow: 'violet' as const, image: '/images/pillars/strategic-insights-v2.jpg' },
    { icon: '🔧', title: 'Financial Tools', desc: 'Practical frameworks and calculators for financial analysis.', href: '/tools', glow: 'amber' as const, image: '/images/pillars/financial-tools-v2.jpg' },
    { icon: '📊', title: 'Data Lab', desc: 'Analytics projects, Power BI dashboards, and Python data analyses.', href: '/data-lab', glow: 'aurora' as const, image: '/images/pillars/data-lab-v2.jpg' },
    { icon: '📁', title: 'Case Studies', desc: 'Case studies documenting challenges, analyses, and stated outcomes.', href: '/case-studies', glow: 'blue' as const, image: '/images/pillars/case-studies-v2.jpg' },
    { icon: '🎓', title: 'Study Material', desc: 'Learn finance, business analytics, and research methods — from beginner to advanced.', href: '/study', glow: 'cyan' as const, image: '/images/pillars/study-material-v2.jpg' },
  ]

  const trackersData = trackers ?? [
    { emoji: '🚀', sector: 'Quick Commerce', metric: 'Explore demand, order economics and sector indicators.', href: '/tracker/quick-commerce', value: null, prefix: '', suffix: '', label: '' },
    { emoji: '💰', sector: 'Fintech', metric: 'Explore digital payments and financial technology indicators.', href: '/tracker/fintech', value: null, prefix: '', suffix: '', label: '' },
    { emoji: '⚡', sector: 'EV', metric: 'Explore electric vehicle adoption and industry economics.', href: '/tracker/ev', value: null, prefix: '', suffix: '', label: '' },
    { emoji: '🍔', sector: 'Food Delivery', metric: 'Explore delivery demand and commercial performance.', href: '/tracker/food-delivery', value: null, prefix: '', suffix: '', label: '' },
  ]

  return (
    <>
      <FinanceTermsCarousel terms={featuredTerms} />

      {/* ===== FLAGSHIP PRO & INSTITUTIONAL PRODUCTS ===== */}
      <FlagshipProductsSection />

      {/* ===== PLATFORM PILLARS ===== */}
      {!disabled.has('PILLARS') && (<section className="relative py-28 bg-cinema-ink overflow-hidden">
        <div className="absolute inset-0 cinema-grid opacity-30" />
        <div className="absolute inset-0 cinema-noise" />
        <div className="wrap relative z-10">
          <ScrollReveal>
            <SectionHeader
              label="What We Do"
              title="Platform Pillars of Financial Intelligence"
              align="center"
              light
            />
          </ScrollReveal>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 mt-16">
            {pillars.map((pillar, i) => (
              <ScrollReveal key={pillar.title} delay={i * 80}>
                <GlassCard3D glow={pillar.glow} className="h-full">
                  <Link href={pillar.href} prefetch={false} className="block h-full group cursor-pointer">
                    {/* Cinematic 3D image header */}
                    <div className="relative h-52 md:h-56 overflow-hidden">
                      <Image
                        src={pillar.image}
                        alt={pillar.title}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        loading="lazy"
                        quality={90}
                        className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-110"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#121419] via-[#121419]/30 to-transparent" />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-transparent to-black/50" />
                      {/* Glow vignette */}
                      <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                        style={{ background: `radial-gradient(ellipse at 50% 110%, rgba(59,130,246,0.25), transparent 70%)` }}
                      />
                    </div>
                    {/* Content */}
                    <div className="p-7 pt-5">
                      <div className="w-14 h-14 -mt-16 mb-5 rounded-2xl glass-cinema-light flex items-center justify-center text-3xl group-hover:scale-110 transition-transform duration-300 border border-white/10 shadow-lg shadow-black/40 relative">
                        {pillar.icon}
                      </div>
                      <h3 className="text-xl font-bold text-white mb-3 group-hover:text-brand-hover transition-colors">
                        {pillar.title}
                      </h3>
                      <p className="text-sm text-gray-400 leading-relaxed flex-1">
                        {pillar.desc}
                      </p>
                      <span className="inline-flex items-center gap-1 mt-5 text-sm text-cinema-cyan group-hover:gap-2 transition-all">
                        Explore →
                      </span>
                    </div>
                  </Link>
                </GlassCard3D>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>)}

      {/* Promotion slot: HOME_SECTION */}
      <PromotionSlot slot="HOME_SECTION" path="/resources" />

      {/* ===== COURSES ===== */}
      <CoursesSection />

      {/* ===== DATA LAB ===== */}
      <HomeDataLabSection />

      {/* ===== FEATURED RESEARCH ===== */}
      {!disabled.has('RESEARCH') && (<section className="relative py-24 bg-cinema-black overflow-hidden">
        <div className="absolute inset-0 cinema-mesh opacity-20" />
        <div className="wrap relative z-10">
          <ScrollReveal>
            <SectionHeader
              label="Research"
              title="Featured Research"
              subtitle="Deep dives into emerging trends and market dynamics"
              align="center"
              light
            />
          </ScrollReveal>
          <div className="mt-14">
            <ResearchGrid posts={research} />
          </div>
        </div>
      </section>)}

      {/* ===== SECTOR INTELLIGENCE TRACKERS ===== */}
      {trackersData.length > 0 && (<section className="relative py-24 bg-cinema-ink overflow-hidden">
        <div className="absolute inset-0 cinema-grid opacity-20" />
        <div className="wrap relative z-10">
          <ScrollReveal>
            <SectionHeader
              label="Stored Sector Indicators"
              title="Sector Intelligence Trackers"
              subtitle="Historical snapshots. Open a sector to explore the underlying metrics and reporting periods."
              align="center"
              light
            />
          </ScrollReveal>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 mt-12">
            {trackersData.map((tracker, i) => {
              const videoSlug = trackerSlug(tracker.href);
              return (
                <ScrollReveal key={`${tracker.sector}-${i}`} delay={i * 80}>
                  <GlassCard3D glow="cyan" className="h-full overflow-hidden">
                    <Link href={tracker.href} prefetch={false} className="block h-full cursor-pointer">
                      <div className="relative h-44 w-full overflow-hidden bg-surface">
                        {videoSlug && <SectorVideo slug={videoSlug} />}
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                        <div className="pointer-events-none absolute bottom-3 left-4 flex items-center gap-2">
                          <span className="text-xl">{tracker.emoji}</span>
                          <span className="text-lg font-bold text-white drop-shadow">{tracker.sector}</span>
                        </div>
                      </div>
                      <div className="p-6">
                        {tracker.value !== null && (
                          <>
                            <p className="text-3xl font-bold cinema-text-gradient mb-2">
                              <AnimatedCounter value={tracker.value} decimals={Number.isInteger(tracker.value) ? 0 : 1} prefix={tracker.prefix ?? ''} suffix={tracker.suffix ?? ''} duration={2000} />
                            </p>
                            <p className="text-xs text-gray-500 uppercase tracking-wider mb-3">{tracker.label}</p>
                          </>
                        )}
                        <p className="text-sm text-gray-400 mb-4">{tracker.metric}</p>
                        <div className="inline-flex items-center gap-1 px-3 py-1 glass-cinema-light text-amber-300 text-xs rounded-full">
                          🔒 Full tracker sections require Pro access
                        </div>
                      </div>
                    </Link>
                  </GlassCard3D>
                </ScrollReveal>
              );
            })}
          </div>
          <div className="text-center mt-12">
            <MagneticButton3D href="/tracker" variant="outline" className="px-6 py-2.5 text-sm">
              View All Trackers →
            </MagneticButton3D>
          </div>
        </div>
      </section>)}

      {/* ===== LATEST INSIGHTS ===== */}
      {!disabled.has('INSIGHTS') && (<section className="relative py-24 bg-cinema-black overflow-hidden">
        <div className="absolute inset-0 cinema-mesh opacity-15" />
        <div className="wrap relative z-10">
          <ScrollReveal>
            <SectionHeader
              label="Insights"
              title="Latest Insights"
              subtitle="Timely analysis and market intelligence"
              align="center"
              light
            />
          </ScrollReveal>
          <div className="mt-14">
            <InsightGrid posts={insights} />
          </div>
        </div>
      </section>)}

      {/* ===== SERVICES CTA ===== */}
      <section className="relative py-28 overflow-hidden bg-cinema-ink">
        <div className="absolute inset-0 cinema-mesh opacity-50" />
        <div className="absolute inset-0 cinema-noise" />
        {/* Glow orbs */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-cinema-glow-blue/20 blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full bg-cinema-violet/20 blur-[120px]" />
        <div className="wrap text-center relative z-10">
          <ScrollReveal>
            <RevealText
              as="h2"
              className="text-4xl md:text-5xl font-bold text-white mb-6"
              stagger={0.05}
            >
              Ready to Transform Your Financial Intelligence?
            </RevealText>
            <p className="text-xl mb-10 max-w-2xl mx-auto text-gray-300 leading-relaxed">
              Access our comprehensive suite of research tools, data analytics, and expert insights to stay ahead in the financial markets.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <MagneticButton3D href="/services" variant="solid" className="px-7 py-3 text-base">
                View Enquiry Topics
              </MagneticButton3D>
              <MagneticButton3D href="/contact" variant="outline" className="px-7 py-3 text-base">
                Get in Touch
              </MagneticButton3D>
            </div>
          </ScrollReveal>
        </div>
        {/* Promotion slot: CTA_SECTION */}
        <div className="relative z-10 pt-10">
          <PromotionSlot slot="CTA_SECTION" path="/resources" />
        </div>
      </section>

      {/* ===== PODCAST ===== */}
      {!disabled.has('PODCAST') && (<section className="relative py-24 bg-cinema-black overflow-hidden">
        <div className="absolute inset-0 cinema-grid opacity-20" />
        <div className="wrap relative z-10">
          <ScrollReveal>
            <SectionHeader
              label="Kunwar Analytics Podcast"
              title="Market Intelligence in 30 Minutes"
              align="center"
              light
            />
          </ScrollReveal>
          <div className="mt-12 max-w-4xl mx-auto">
            <ScrollReveal delay={100}>
              <GlassCard3D glow="aurora" className="h-full">
                <div className="p-8 flex flex-col md:flex-row gap-6 items-start">
                  <div className="flex-shrink-0">
                    <div className="text-6xl font-bold cinema-text-glow">01</div>
                    <div className="mt-3 px-3 py-1 glass-cinema-light text-cinema-aurora text-xs font-medium rounded-full inline-block">
                      Deep Dive
                    </div>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-2xl font-bold text-white mb-3">
                      Episode 1: Blinkit EBITDA Breakdown
                    </h3>
                    <p className="text-gray-400 leading-relaxed mb-6">
                      A detailed analysis of Blinkit's path to profitability, unit economics, and the broader quick‑commerce landscape in India. We break down the key drivers, competitive moats, and what it means for investors.
                    </p>
                    <div className="flex flex-wrap gap-4">
                      <MagneticButton3D href="/podcast/ep001-blinkit-ebitda-breakdown" variant="outline" className="px-5 py-2 text-sm">
                        Listen & Read Notes →
                      </MagneticButton3D>
                      <Link href="/podcast" className="text-sm text-cinema-cyan hover:underline self-center">
                        All Episodes →
                      </Link>
                    </div>
                  </div>
                </div>
              </GlassCard3D>
            </ScrollReveal>
          </div>
        </div>
      </section>)}

      <RelatedContentSection sourceType="PAGE" sourceSlug="home" />
      <ContentFaq relatedType="PAGE" relatedSlug="home" title="Frequently asked questions" />

      {/* ===== NEWSLETTER ===== */}
      <section className="relative py-24 bg-cinema-ink overflow-hidden">
        <div className="absolute inset-0 cinema-mesh opacity-30" />
        <div className="wrap relative z-10">
          <div className="max-w-2xl mx-auto text-center">
            <ScrollReveal>
              <SectionHeader
                label="Stay Updated"
                title="Research Updates"
                subtitle="Explore the latest research, insights, and market analysis. Newsletter email delivery is not currently configured."
                align="center"
                light
              />
            </ScrollReveal>
            <ScrollReveal delay={200}>
              <NewsletterForm />
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Promotion slot: FOOTER */}
      <PromotionSlot slot="FOOTER" path="/resources" />

      {/* Global Forecasting Ticker */}
      <GlobalForecastingTicker />
    </>
  );
}
