import { describe, it, expect } from 'vitest'
import {
  normalizeFund,
  overlapMatrix,
  effectiveNumberOfFunds,
  commonStocks,
  lookThrough,
  autoBalance,
  neffTakeaway,
} from './overlapEngine.js'
import { SAMPLE_FUNDS } from '../data/sampleFunds.js'

const mk = (name, rows) =>
  normalizeFund({
    fundName: name,
    holdings: rows.map(([isin, w], i) => ({ stockName: `S${i}${isin}`, isin, sector: 'X', weightPct: w })),
  })

const I = (n) => `INE${String(n).padStart(6, '0')}01010`.slice(0, 12)

describe('normalizeFund', () => {
  it('rescales to exactly 100', () => {
    const f = mk('a', [[I(1), 30], [I(2), 20], [I(3), 10]])
    expect(f.holdings.reduce((s, h) => s + h.weightPct, 0)).toBeCloseTo(100, 10)
    expect(f.holdings[0].weightPct).toBeCloseTo(50, 10)
  })
  it('merges duplicate ISINs and drops bad rows', () => {
    const f = normalizeFund({
      holdings: [
        { stockName: 'A', isin: I(1), weightPct: 5 },
        { stockName: 'A Ltd.', isin: I(1), weightPct: 5 },
        { stockName: 'Cash', isin: '', weightPct: 3 },
        { stockName: 'Neg', isin: I(2), weightPct: -1 },
      ],
    })
    expect(f.holdings).toHaveLength(1)
    expect(f.skippedRows).toBe(2)
    expect(f.holdings[0].weightPct).toBeCloseTo(100, 10)
  })
})

describe('overlap', () => {
  it('matches by ISIN not name, uses min weight', () => {
    const a = normalizeFund({ holdings: [
      { stockName: 'HDFC Bank', isin: I(1), weightPct: 80 },
      { stockName: 'Foo', isin: I(2), weightPct: 20 },
    ] })
    const b = normalizeFund({ holdings: [
      { stockName: 'HDFC Bank Ltd.', isin: I(1), weightPct: 50 },
      { stockName: 'Foo', isin: I(3), weightPct: 50 },
    ] })
    const O = overlapMatrix([a, b])
    expect(O[0][1]).toBeCloseTo(0.5, 10) // min(80,50)=50, 'Foo' differs by ISIN
    expect(O[0][0]).toBe(1)
    expect(O[1][0]).toBe(O[0][1])
  })
})

describe('N_eff', () => {
  const eq = [0.2, 0.2, 0.2, 0.2, 0.2]
  it('identical funds -> 1', () => {
    const f = mk('a', [[I(1), 60], [I(2), 40]])
    const funds = Array(5).fill(f)
    expect(effectiveNumberOfFunds(eq, overlapMatrix(funds))).toBeCloseTo(1, 10)
  })
  it('disjoint funds -> 5', () => {
    const funds = [1, 2, 3, 4, 5].map((k) => mk('f' + k, [[I(k * 10), 50], [I(k * 10 + 1), 50]]))
    expect(effectiveNumberOfFunds(eq, overlapMatrix(funds))).toBeCloseTo(5, 10)
  })
  it('PDF worked example: avg overlap 40.5%, equal weights -> 1.9', () => {
    const O = Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, j) => (i === j ? 1 : 0.405)))
    const n = effectiveNumberOfFunds(eq, O)
    expect(n).toBeCloseTo(5 / (1 + 4 * 0.405), 10)
    expect(n.toFixed(1)).toBe('1.9')
    expect(neffTakeaway(n, 5)).toBe('Your 5 funds diversify roughly like 1.9 independent funds.')
  })
  it('normalises allocation and handles all-zero', () => {
    const O = [[1, 0], [0, 1]]
    expect(effectiveNumberOfFunds([50, 50], O)).toBeCloseTo(2, 10)
    expect(effectiveNumberOfFunds([0, 0], O)).toBeNull()
  })
})

describe('common stocks and look-through', () => {
  const funds = [
    mk('a', [[I(1), 50], [I(2), 50]]),
    mk('b', [[I(1), 50], [I(3), 50]]),
    mk('c', [[I(1), 20], [I(2), 80]]),
  ]
  it('filters by min fund count with holder-average weight', () => {
    const c3 = commonStocks(funds, 3)
    expect(c3).toHaveLength(1)
    expect(c3[0].count).toBe(3)
    expect(c3[0].avgWeight).toBeCloseTo((50 + 50 + 20) / 3, 10)
    expect(commonStocks(funds, 2).length).toBe(2)
  })
  it('look-through sums to 100 for allocation summing to 1', () => {
    const lt = lookThrough(funds, [0.5, 0.25, 0.25])
    expect(lt.allStocks.reduce((s, x) => s + x.weight, 0)).toBeCloseTo(100, 10)
    const s1 = lt.allStocks.find((x) => x.isin === I(1))
    expect(s1.weight).toBeCloseTo(0.5 * 50 + 0.25 * 50 + 0.25 * 20, 10)
  })
})

describe('autoBalance', () => {
  it('totals exactly 100', () => {
    expect(autoBalance([20, 20, 20, 20, 10]).reduce((s, x) => s + x, 0)).toBe(100)
    expect(autoBalance([0, 0, 0]).reduce((s, x) => s + x, 0)).toBe(100)
    expect(autoBalance([33, 33, 33]).reduce((s, x) => s + x, 0)).toBe(100)
  })
})

describe('sample dataset', () => {
  it('has 5 funds that normalise and overlap sensibly', () => {
    expect(SAMPLE_FUNDS).toHaveLength(5)
    const funds = SAMPLE_FUNDS.map(normalizeFund)
    funds.forEach((f) => expect(f.holdings.reduce((s, h) => s + h.weightPct, 0)).toBeCloseTo(100, 8))
    const O = overlapMatrix(funds)
    expect(O[0][1]).toBeGreaterThan(O[0][4]) // two large caps overlap more than large vs small
    expect(commonStocks(funds, 3).length).toBeGreaterThan(0)
  })
})
