import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import HeroFinancialVisual from './HeroFinancialVisual'
import s from './CinematicHero.module.css'

type HeroStats = Array<{ title: string; subtitle: string | null }>
export function CinematicHeroStats({ stats }: { stats?: HeroStats }) {
  if (!stats?.length) return null
  return <dl className={s.stats}>{stats.map((stat, i) => (
    <div key={i}><dt>{stat.subtitle}</dt><dd>{stat.title}</dd></div>
  ))}</dl>
}

export default function CinematicHero({ stats, statsContent }: { stats?: HeroStats; statsContent?: ReactNode }) {
  return (
    <section className={s.hero} aria-labelledby="home-title">
      <div className={s.inner}>
        <div className={s.intro}>
          <p className={s.eyebrow}>Kunwar Analytics <span /> India</p>
          <h1 id="home-title">Financial intelligence.<br /><em>Built for decisions.</em></h1>
          <p className={s.lead}>Analyze business performance, research markets, model cash flows, and build finance skills. One platform with clear paths for businesses, analysts and learners.</p>
          <div className={s.actions}>
            <Link href="/business-solutions/dashboard" prefetch={false}>Business Dashboard <ArrowRight size={18} aria-hidden /></Link>
            <Link href="/tools/financial-modelling" prefetch={false}>Financial modelling <ArrowRight size={18} aria-hidden /></Link>
            <Link href="/research" prefetch={false}>Browse research <ArrowUpRight size={17} aria-hidden /></Link>
          </div>
          <nav className={s.quick} aria-label="Explore Kunwar Analytics">
            <Link href="/learning-dashboard" prefetch={false}>Learning dashboard</Link>
            <Link href="/company" prefetch={false}>Companies</Link>
            <Link href="/markets" prefetch={false}>Markets</Link>
            <Link href="/insights" prefetch={false}>Insights</Link>
            <Link href="/study/course" prefetch={false}>Courses</Link>
          </nav>
          <Link href="/about#founder" prefetch={false} className={s.founder}>
            <Image src="/images/sumit-singh-384.webp" width={384} height={384} alt="" unoptimized />
            <span>
              <strong>Sumit Singh <ArrowUpRight size={16} aria-hidden /></strong>
              Founder, Kunwar Analytics
            </span>
          </Link>
          {statsContent ?? <CinematicHeroStats stats={stats} />}
        </div>
        <HeroFinancialVisual />
      </div>
    </section>
  )
}
