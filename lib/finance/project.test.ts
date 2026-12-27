import { describe, expect, it } from 'vitest'
import { projectModel, projectExample, projectCSV, presentValue } from './project'

describe('Project appraisal in lakh rupees', () => {
  it('charges the investment at time zero and discounts year-end receipts', () => {
    const m = projectModel({ cost: 100, rate: 10, flows: [0, 121, 0, 0, 0] })
    expect(m.npv).toBe(0)
    expect(m.irr).toBeCloseTo(10, 8)
    expect(m.payback).toBe(2)
    expect(m.rows[0].balance).toBe(-100)
  })
  it('uses cash amounts unchanged at a zero discount rate and allows negative IRR', () => {
    const m = projectModel({ cost: 100, rate: 0, flows: [80, 0, 0, 0, 0] })
    expect(m.npv).toBe(-20)
    expect(m.irr).toBeCloseTo(-20)
    expect(m.payback).toBeNull()
  })
  it('checks the IRR independently with discounted flows and reports first recovery', () => {
    const m = projectModel(projectExample)
    expect(presentValue(100, projectExample.flows, m.irr!)).toBeCloseTo(0, 8)
    expect(m.payback).toBe(5)
    expect(m.rows[5].cash).toBe(62)
    expect(m.npv).toBeCloseTo(18/1.12 + 24/1.12**2 + 32/1.12**3 + 40/1.12**4 + 48/1.12**5 - 100, 8)
  })
  it('does not report an arbitrary IRR on nonconventional cash flows', () => {
    const p = { ...projectExample, flows: [230, -132, 0, 0, 0] }
    expect(projectModel(p).irr).toBeNull()
    expect(projectModel(p, 'downside').rows[2].amount).toBeCloseTo(-158.4)
    expect(projectModel(p, 'upside').npv).toBeGreaterThan(projectModel(p).npv)
    expect(projectModel({ ...p, flows: [0, 0, 0, 0, 0] }).irr).toBeNull()
  })
  it('rejects missing, invalid or out-of-range amounts', () => {
    for (const invalid of [{ rate: NaN }, { rate: 101 }, { cost: 0 }, { flows: [5] }, { cost: Infinity }]) {
      expect(() => projectModel({ ...projectExample, ...invalid })).toThrow(RangeError)
    }
  })
  it('exports the selected case and never changes the original example', () => {
    const csv = projectCSV(projectExample, 'downside')
    expect(csv).toContain('1,14.400000,')
    expect(csv).toContain('0,-100.000000,')
    expect(projectExample.flows[0]).toBe(18)
  })
})
