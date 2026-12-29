import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight, ChevronRight } from 'lucide-react'
import ProjectLab from '@/components/tools/ProjectLab'
import s from '@/components/tools/ProjectLab.module.css'

const title = 'Financial Modelling Lab | NPV, IRR & Discounted Payback'
const description = 'Build a five-year cash flow model, compare three project scenarios and unlock official CSV export with Pro. Explore DCF valuation, WACC, financial statements and modelling lessons.'
export const metadata: Metadata = {
  title: { absolute: title + ' | Kunwar Analytics' }, description,
  alternates: { canonical: '/tools/financial-modelling' },
  openGraph: { title, description, url: 'https://kunwaranalytics.in/tools/financial-modelling' },
}

const resources = [
  ['Business data', 'Connect CSV and Excel reports', '/business-solutions/data-workbench'],
  ['Cost of capital', 'Estimate WACC', '/tools/wacc-calculator'],
  ['Company valuation', 'Open the DCF model', '/tools/dcf-valuation-model'],
  ['Financial statements · Pro', 'Build a three-statement model', '/tools/3-statement-model'],
  ['Learn the method', 'Study capital budgeting', '/study/course/academy-capital-budgeting'],
  ['Excel practice', 'Financial modelling & valuation', '/pgdm/financial-modeling-valuation'],
  ['Finance tools', 'Explore all calculators', '/tools'],
]

export default function ModellingPage() {
  return (
    <article className={s.lab}>
      <nav aria-label="Breadcrumb" className={s.crumb}>
        <Link href="/" prefetch={false}>Home</Link><ChevronRight size={14} aria-hidden />
        <Link href="/tools" prefetch={false}>Tools</Link><ChevronRight size={14} aria-hidden />
        <span aria-current="page">Financial modelling</span>
      </nav>
      <header className={s.intro}>
        <p>Financial modelling lab</p>
        <h1>Project cash flow model</h1>
        <p>Compare the value of a five-year project across three scenarios. Start with the example or enter your own figures.</p>
      </header>
      <ProjectLab />
      <details className={s.method}>
        <summary>How the calculations work</summary>
        <p><b>Net present value (NPV)</b> is the sum of the five discounted year-end cash flows less the initial outlay. Each flow is divided by (1 + annual rate) raised to its year number. There is no automatic terminal value.</p>
        <p><b>Internal rate of return (IRR)</b> is the annual rate at which NPV equals zero. The model calculates it only for a positive outlay followed by non-negative flows with at least one receipt.</p>
        <p><b>Discounted payback</b> is the first year-end when cumulative present value reaches zero or above. Later costs can make it negative again. Results are rounded only for display.</p>
        <p>To check in Excel, put the negative initial outlay in B2 and years 1–5 in B3 through B7. With the discount rate stored as a percentage in E1, use <code>=NPV(E1,B3:B7)+B2</code> and <code>=IRR(B2:B7)</code>.</p>
        <p>Illustrative estimates for learning. This model uses your cash flows without independently estimating risk or taxes.</p>
      </details>
      <section className={s.section}>
        <h2>Related models and courses</h2>
        <div className={s.resources}>{resources.map(([topic, label, url]) => (
          <Link href={url} key={url} prefetch={false}>
            <span>{topic}</span><strong>{label} <ArrowUpRight size={16} aria-hidden /></strong>
          </Link>
        ))}</div>
      </section>
    </article>
  )
}
