'use client'

import { useEffect, useState } from 'react'
import { Download, RotateCcw } from 'lucide-react'
import ExportButton from '@/components/business-solutions/ExportButton'
import { cases, projectCSV, projectExample, projectModel, type CaseKey } from '@/lib/finance/project'
import ProjectChart, { Cases, amount, percent } from './ProjectChart'
import s from './ProjectLab.module.css'

const original = [projectExample.cost, projectExample.rate, ...projectExample.flows].map(String)
const labels = ['Initial outlay', 'Discount rate', 'Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5']

export default function ProjectLab() {
  const [inputs, setInputs] = useState(original)
  const [scenario, setScenario] = useState<CaseKey>('base')
  useEffect(() => {
    function readCase() {
      const match = cases.find(c => '#' + c.key === window.location.hash)
      if (match) setScenario(match.key)
    }
    readCase()
    window.addEventListener('hashchange', readCase)
    return () => window.removeEventListener('hashchange', readCase)
  }, [])
  function select(key: CaseKey) {
    setScenario(key)
    window.history.replaceState(window.history.state, '', '#' + key)
  }

  const errors = inputs.map((value, i) => {
    const n = Number(value)
    if (!value.trim() || !Number.isFinite(n)) return 'Enter a number'
    if (i === 1) return n < 0 || n > 100 ? 'Use 0 to 100%' : ''
    if (i === 0 && n < 0.01) return 'Minimum ₹0.01 lakh'
    return Math.abs(n) > 1e6 ? 'Maximum ±10,00,000 lakh' : ''
  })
  const [cost, rate, ...flows] = inputs.map(Number)
  const project = { cost, rate, flows }
  const results = errors.some(Boolean) ? [] : cases.map(c => ({ ...c, model: projectModel(project, c.key) }))
  const current = results.find(r => r.key === scenario)

  function exportCSV() {
    if (!current) return
    const href = URL.createObjectURL(new Blob([projectCSV(project, scenario)], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = href
    anchor.download = `project-${scenario}.csv`
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(href), 1000)
  }

  function field(index: number) {
    const name = labels[index]
    return (
      <label key={index} className={s.field}>
        <span>{name}</span>
        <span className={s.box}>
          <input type="number" inputMode={index < 2 ? 'decimal' : undefined} aria-label={name}
            aria-invalid={!!errors[index]} aria-describedby={errors[index] ? 'error-' + index : undefined}
            min={index === 0 ? 0.01 : index === 1 ? 0 : -1e6} max={index === 1 ? 100 : 1e6} step="any"
            value={inputs[index]} onChange={e => {
              const value = e.currentTarget.value
              setInputs(old => old.map((v, i) => i === index ? value : v))
            }} />
          <small>{index === 1 ? '%' : '₹ L'}</small>
        </span>
        {errors[index] && <span className={s.error} id={'error-' + index}>{errors[index]}</span>}
      </label>
    )
  }

  return (
    <>
      <div className={s.workspace}>
        <section className={s.inputs} aria-labelledby="assumptions-title">
          <div className={s.heading}>
            <h2 id="assumptions-title">Assumptions</h2>
            <button type="button" onClick={() => { setInputs(original); select('base') }}>
              <RotateCcw size={15} aria-hidden /> Reset example
            </button>
          </div>
          <p>Enter amounts in ₹ lakh. Use a positive number for the investment paid today.</p>
          <div className={s.pair}>{field(0)}{field(1)}</div>
          <h3>Annual net cash flows</h3>
          <p>Enter a negative value for a net cost. Include any resale proceeds in year 5.</p>
          <div className={s.flows}>{[2, 3, 4, 5, 6].map(field)}</div>
          <p className={s.local}>Your inputs stay in this tab. Results are viewable free; official CSV downloads require Pro.</p>
        </section>
        <section className={s.results} aria-label="Scenario results">
          <Cases value={scenario} select={select} />
          {current ? <>
            <div className={s.numbers} aria-live="polite" aria-atomic="true">
              <div>NPV (₹ lakh)<strong>{amount(current.model.npv)}</strong></div>
              <div>Annual IRR<strong>{percent(current.model.irr)}</strong></div>
              <div>Discounted payback<strong>{current.model.payback ? 'Year ' + current.model.payback : 'Not by Y5'}</strong></div>
            </div>
            <ProjectChart model={current.model} />
            <p>{scenario === 'base' ? 'Base uses the cash flows entered.' : scenario === 'downside' ? 'Downside reduces receipts by 20% and increases costs by 20%.' : 'Upside increases receipts by 20% and reduces costs by 20%.'} The outlay and discount rate stay fixed.</p>
            {current.model.irr === null && <p>IRR is hidden when future flows include costs or there are no positive receipts. Compare NPV instead.</p>}
          </> : <p role="alert">Complete the highlighted inputs to see the updated comparison.</p>}
        </section>
      </div>

      {current && <>
        <section className={s.section}>
          <h2>Compare scenarios</h2>
          <div className={s.scenarios}>
            {results.map(({ key, label, model }) => (
              <button type="button" key={key} aria-pressed={key === scenario} onClick={() => select(key)}>
                <span>{label} · NPV</span>
                <strong>{amount(model.npv)} lakh</strong>
                <span>IRR {percent(model.irr)} · {model.payback ? 'Recovery in Y' + model.payback : 'No recovery by Y5'}</span>
              </button>
            ))}
          </div>
        </section>
        <section className={s.section}>
          <div className={s.heading}>
            <h2>{current.label} cash flows</h2>
            <ExportButton className={s.export} onExport={exportCSV}><Download size={16} aria-hidden /> Download CSV</ExportButton>
          </div>
          <div className={s.sheet} role="region" aria-label="Cash flow schedule in lakh rupees" tabIndex={0}>
            <table>
              <caption>All amounts in ₹ lakh · Year 0 is today</caption>
              <thead><tr><th scope="col">Year</th><th scope="col">Net cash flow</th><th scope="col">Present value</th><th scope="col">Cumulative cash</th><th scope="col">Cumulative PV</th></tr></thead>
              <tbody>{current.model.rows.map(r => (
                <tr key={r.year}><th scope="row">{r.year || 'Today'}</th><td>{amount(r.amount)}</td><td>{amount(r.pv)}</td><td>{amount(r.cash)}</td><td>{amount(r.balance)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      </>}
    </>
  )
}
