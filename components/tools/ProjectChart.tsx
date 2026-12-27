'use client'

import { useId } from 'react'
import { cases, type CaseKey, type Projection } from '@/lib/finance/project'
import styles from './ProjectChart.module.css'

const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 })
export const amount = (value: number) => number.format(Math.abs(value) < 0.005 ? 0 : value)
export const percent = (value: number | null) => value === null ? 'N/A' : amount(value) + '%'

export function Cases({ value, select }: { value: CaseKey; select: (key: CaseKey) => void }) {
  return (
    <div className={styles.cases} role="group" aria-label="Cash flow scenario">
      {cases.map(c => (
        <button key={c.key} type="button" aria-pressed={value === c.key} onClick={() => select(c.key)}>
          {c.label}
        </button>
      ))}
    </div>
  )
}

export default function ProjectChart({ model }: { model: Projection }) {
  const gradient = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const vals = model.rows.flatMap(r => [r.cash, r.balance])
  const low = Math.min(...vals, 0), high = Math.max(...vals, 0)
  const y = (v: number) => 12 + (high - v) / (high - low) * 137
  const x = (year: number) => 15 + year * 78
  const line = (key: 'cash' | 'balance') => model.rows.map(r => x(r.year) + ',' + y(r[key])).join(' ')
  const zero = y(0)
  return (
    <div className={styles.chart}>
      <div className={styles.legend}><span>Cumulative cash</span><span>Discounted cash</span><small>₹ lakh</small></div>
      <svg viewBox="0 0 420 186" role="img" aria-label={`Cumulative cash from a negative ${amount(-model.rows[0].cash)} lakh today to ${amount(model.rows[5].cash)} lakh in year five. Discounted balance ${amount(model.npv)} lakh.`}>
        <defs>
          <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#53e2c3" stopOpacity=".31" />
            <stop offset="1" stopColor="#53e2c3" stopOpacity=".01" />
          </linearGradient>
        </defs>
        {model.rows.map(r => (
          <g key={r.year}>
            <path d={`M${x(r.year)} 7v150`} stroke="#a7cbd3" opacity=".13" strokeDasharray="2 4" />
            <text x={x(r.year)} y="179" fontSize="12" textAnchor="middle" fill="#b4cbd4">{r.year ? 'Y' + r.year : 'Y0'}</text>
          </g>
        ))}
        <polygon points={`15,157 ${line('balance')} 405,157`} fill={`url(#${gradient})`} />
        <path d={`M15 ${zero}H405`} stroke="#aec7d1" opacity=".52" strokeDasharray="4 5" />
        <text x="2" y={zero + 4} fontSize="11" fill="#c3d7df">0</text>
        <polyline points={line('cash')} stroke="#ffc276" strokeWidth="2.4" strokeLinejoin="round" fill="none" strokeDasharray="6 4" />
        <polyline points={line('balance')} stroke="#61efd0" strokeWidth="3.2" strokeLinejoin="round" fill="none" />
        {model.rows.map(r => (
          <circle key={r.year} cx={x(r.year)} cy={y(r.balance)} r={r.year === 5 ? 5 : 3.5} fill="#082430" stroke="#72f6d5" strokeWidth="2">
            <title>{`Year ${r.year} · cumulative ${amount(r.cash)} · discounted ${amount(r.balance)} lakh`}</title>
          </circle>
        ))}
      </svg>
    </div>
  )
}
