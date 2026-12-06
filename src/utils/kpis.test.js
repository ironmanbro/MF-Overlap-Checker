import { describe, expect, it } from 'vitest'
import { computeKpis, diversificationBand } from './kpis.js'

describe('kpis', () => {
  it('scores N_eff against the active fund count', () => {
    const k = computeKpis({ funds: [1, 2, 3, 4, 5], neff: 2.5, lt: { allStocks: [{ stockName: 'X', weight: 7.5, isin: 'INE1' }, { weight: 1 }] }, common3: 1 })
    expect(k.score).toBeCloseTo(50)
    expect(k.peak).toEqual({ name: 'X', weight: 7.5, isin: 'INE1' })
    expect(k.unique).toBe(2)
    expect(k.multi).toBe(1)
  })
  it('handles missing data', () => {
    const k = computeKpis({ funds: [], neff: null, lt: { allStocks: [] }, common3: 0 })
    expect(k.score).toBeNull()
    expect(k.peak).toBeNull()
  })
  it('bands', () => {
    expect(diversificationBand(90).key).toBe('low')
    expect(diversificationBand(50).key).toBe('mid')
    expect(diversificationBand(30).key).toBe('high')
  })
})
