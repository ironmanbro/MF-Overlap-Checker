import { describe, expect, it } from 'vitest'
import { returnsFromHistory } from './nav.js'

const rows = (pairs) => pairs.map(([date, nav]) => ({ date, nav: String(nav) }))

describe('returnsFromHistory', () => {
  it('computes 1Y simple and 3Y annualised returns', () => {
    const r = returnsFromHistory(rows([['04-12-2026', 200], ['04-12-2025', 100], ['04-12-2023', 100], ['04-12-2022', 50]]))
    expect(r.nav).toBe(200)
    expect(r.r1).toBeCloseTo(100, 6)
    expect(r.r3).toBeCloseTo((Math.pow(2, 1 / 3) - 1) * 100, 6)
  })
  it('gives null when the fund is younger than the window', () => {
    const r = returnsFromHistory(rows([['04-12-2026', 120], ['04-06-2026', 100]]))
    expect(r.r1).toBeNull()
    expect(r.r5).toBeNull()
  })
  it('handles junk', () => {
    expect(returnsFromHistory([])).toBeNull()
    expect(returnsFromHistory([{ date: 'x', nav: 'y' }])).toBeNull()
  })
})
