import { describe, expect, it } from 'vitest'
import { sectorOverlap, concentration, stockHolders, diffHoldings } from './insights.js'

const f = (rows) => ({ holdings: rows.map(([isin, stockName, sector, weightPct]) => ({ isin, stockName, sector, weightPct })) })
const A = f([['INE001A01036', 'HDFC Bank', 'Banks', 60], ['INE009A01021', 'Infosys', 'IT', 40]])
const B = f([['INE002A01018', 'Reliance', 'Energy', 50], ['INE090A01021', 'ICICI Bank', 'Banks', 50]])

describe('insights', () => {
  it('sector overlap uses min per sector', () => expect(sectorOverlap(A, B)).toBeCloseTo(0.5, 6))
  it('concentration', () => {
    const c = concentration([{ weight: 50 }, { weight: 30 }, { weight: 20 }])
    expect(c.top1).toBeCloseTo(50, 6)
    expect(c.top10).toBeCloseTo(100, 6)
  })
  it('stock search by name', () => {
    const r = stockHolders([A, B], 'bank')
    expect(r.length).toBe(2)
    expect(stockHolders([A, B], 'x')).toEqual([])
  })
  it('diff finds added, dropped, moved', () => {
    const d = diffHoldings(A.holdings, B.holdings.concat([{ isin: 'INE009A01021', stockName: 'Infosys', weightPct: 10 }]))
    expect(d.nAdded).toBe(2)
    expect(d.nDropped).toBe(1)
    expect(d.moved[0].delta).toBeCloseTo(-30, 6)
  })
})
