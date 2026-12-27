'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, ChartNoAxesCombined } from 'lucide-react'
import { projectExample, projectModel, type CaseKey } from '@/lib/finance/project'
import ProjectChart, { Cases, amount, percent } from '@/components/tools/ProjectChart'
import s from './CinematicHero.module.css'

export default function HeroFinancialVisual() {
  const [scenario, setScenario] = useState<CaseKey>('base')
  const model = projectModel(projectExample, scenario)
  return (
    <section className={s.panel} aria-labelledby="hero-model">
      <div className={s.head}>
        <h2 id="hero-model"><ChartNoAxesCombined size={20} aria-hidden /> Project appraisal</h2>
        <span>Example</span>
      </div>
      <p className={s.note}>₹100 lakh outlay · 5 years · 12% discount rate</p>
      <div className={s.metrics} aria-live="polite" aria-atomic="true">
        <div>Net present value<strong>{model.npv < 0 ? '−' : ''}₹{amount(Math.abs(model.npv))}<small> L</small></strong></div>
        <div>Internal rate of return<strong>{percent(model.irr)}</strong></div>
      </div>
      <ProjectChart model={model} />
      <Cases value={scenario} select={setScenario} />
      <div className={s.panelFoot}>
        <span>{scenario === 'base' ? 'Original cash flows' : scenario === 'upside' ? '+20% annual receipts' : '−20% annual receipts'}</span>
        <Link href={`/tools/financial-modelling#${scenario}`} prefetch={false}>Edit assumptions <ArrowUpRight size={16} aria-hidden /></Link>
      </div>
    </section>
  )
}
