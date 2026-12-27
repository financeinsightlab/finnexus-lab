// All money is in lakh rupees. Year 0 is paid today, subsequent flows arrive at year end.
export const projectExample = { cost: 100, rate: 12, flows: [18, 24, 32, 40, 48] }
export const cases = [
  { key: 'downside', label: 'Downside', delta: -0.2 },
  { key: 'base', label: 'Base', delta: 0 },
  { key: 'upside', label: 'Upside', delta: 0.2 },
] as const
export type CaseKey = typeof cases[number]['key']
export type Project = typeof projectExample

export function presentValue(cost: number, flows: number[], rate: number) {
  return flows.reduce((total, amount, i) => total + amount / (1 + rate / 100) ** (i + 1), -cost)
}

// A conventional series has a unique IRR. Don't silently choose a root for mixed signs.
function irr(cost: number, flows: number[]) {
  if (flows.some(n => n < 0) || !flows.some(n => n > 0)) return null
  let lo = -100
  let hi = 100
  while (presentValue(cost, flows, hi) > 0) hi *= 2
  for (let step = 0; step < 100; step++) {
    const mid = (lo + hi) / 2
    if (presentValue(cost, flows, mid) > 0) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

export function projectModel({ cost, rate, flows }: Project, key: CaseKey = 'base') {
  if (flows.length !== 5 || ![cost, rate, ...flows].every(Number.isFinite) ||
      cost < 0.01 || cost > 1e6 || rate < 0 || rate > 100 || flows.some(n => Math.abs(n) > 1e6)) {
    throw new RangeError('Enter a positive outlay, a rate from 0 to 100 and five annual net cash flows.')
  }
  const delta = cases.find(c => c.key === key)?.delta ?? 0
  // An adverse case increases future costs and decreases future receipts.
  const adjusted = flows.map(n => n + Math.abs(n) * delta)
  let cash = 0, balance = 0
  const rows = [-cost, ...adjusted].map((amount, year) => {
    const pv = amount / (1 + rate / 100) ** year
    cash += amount
    balance += pv
    return { year, amount, pv, cash, balance }
  })
  const payback = rows.find(row => row.balance >= -1e-9)?.year ?? null
  const npv = Math.abs(balance) < 1e-9 ? 0 : balance
  return { npv, irr: irr(cost, adjusted), payback, rows }
}

export type Projection = ReturnType<typeof projectModel>

export function projectCSV(project: Project, key: CaseKey) {
  const model = projectModel(project, key)
  return [
    ['Scenario', key], ['Discount rate (%)', project.rate], ['NPV (INR lakh)', model.npv.toFixed(6)],
    ['IRR (%)', model.irr?.toFixed(6) ?? 'N/A'], ['First discounted recovery year', model.payback ?? 'Beyond horizon'],
    ['Year', 'Cash flow (INR lakh)', 'Present value (INR lakh)', 'Cumulative cash (INR lakh)', 'Cumulative PV (INR lakh)'],
    ...model.rows.map(r => [r.year, ...[r.amount, r.pv, r.cash, r.balance].map(n => n.toFixed(6))]),
  ].map(row => row.join(',')).join('\r\n')
}
