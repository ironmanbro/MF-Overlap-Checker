import { describe, expect, it } from 'vitest'
import { parseCasText, allocFromValues } from './cas.js'

const txt = `Scheme A - Direct Growth ISIN: INF179K01XQ4(Advisor: DIRECT) Closing Unit Balance: 10.5 NAV on 31-Oct-2026: INR 100.00 Valuation on 31-Oct-2026: INR 1,05,000.50
Scheme B ISIN: INF846K01DP8 Closing Unit Balance: 5 Valuation on 31-Oct-2026: INR 45,000.00
Scheme A again ISIN: INF179K01XQ4 Valuation on 31-Oct-2026: INR 1,000.00`
describe('cas', () => {
  it('parses and sums per ISIN', () => {
    const r = parseCasText(txt)
    expect(r.map((x) => x.isin)).toEqual(['INF179K01XQ4', 'INF846K01DP8'])
    expect(r[0].value).toBeCloseTo(106000.5, 2)
  })
  it('allocs sum to 100', () => {
    const a = allocFromValues([{ value: 1 }, { value: 1 }, { value: 1 }])
    expect(a.reduce((s, x) => s + x, 0)).toBe(100)
  })
  it('empty text', () => expect(parseCasText('')).toEqual([]))
})
