import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { searchSchemes } from './resolveFund.js'
import { normalizeUpstream } from '../worker.js'

const master = JSON.parse(readFileSync(new URL('../../public/data/schemes_master.json', import.meta.url), 'utf-8'))

describe('schemes_master.json', () => {
  it('has 1,500+ real schemes across 45+ AMCs', () => {
    expect(master.schemes.length).toBeGreaterThan(1500)
    expect(new Set(master.schemes.map((s) => s.amc)).size).toBeGreaterThan(45)
    expect(master.schemes.every((s) => /^\d+$/.test(s.schemeCode) && s.name && s.amc)).toBe(true)
  })
  it('search finds funds by any words, Direct first', () => {
    const r = searchSchemes(master.schemes, 'hdfc flexi cap')
    expect(r.length).toBeGreaterThan(0)
    expect(r[0].name.toLowerCase()).toContain('flexi')
    expect(r[0].plan).toBe('Direct')
    expect(searchSchemes(master.schemes, 'zzzzqq')).toEqual([])
  })
  it('covers the AMCs named in the brief', () => {
    for (const k of ['HDFC', 'ICICI Prudential', 'SBI', 'PPFAS', 'Nippon', 'Kotak', 'Motilal', 'quant'])
      expect(master.schemes.some((s) => s.amc.toLowerCase().includes(k.toLowerCase()))).toBe(true)
  })
})

describe('normalizeUpstream', () => {
  it('reads common shapes, drops non-equity, rescales to 100', () => {
    const r = normalizeUpstream({
      data: { holdings: [
        { stock_name: 'HDFC Bank', isin: 'INE040A01034', sector: 'Banks', weight: '9.5%' },
        { stock_name: 'ICICI Bank', ISIN: 'INE090A01021', percentage: 7 },
        { name: 'Bond', isin: 'INE001A07XX1', weight: 3 },
        { name: 'Cash', isin: '', weight: 2 },
      ] },
      as_of: '2026-10-31',
    })
    expect(r.holdings).toHaveLength(2)
    expect(r.holdings.reduce((s, h) => s + h.weightPct, 0)).toBeCloseTo(100, 4)
    expect(r.asOfDate).toBe('2026-10-31')
  })
  it('reads the RapidAPI shape (snapshot_date, weight_pct, instrument_name)', () => {
    const r = normalizeUpstream({
      amfi_code: '122639',
      snapshot: { snapshot_date: '2026-10-31' },
      holdings: [
        { instrument_name: 'HDFC Bank Ltd', isin: 'INE040A01034', industry: 'Banks', weight_pct: 6 },
        { instrument_name: 'Infosys Ltd', isin: 'INE009A01021', industry: 'IT', weight_pct: 2 },
      ],
    })
    expect(r.asOfDate).toBe('2026-10-31')
    expect(r.holdings[0].stockName).toBe('HDFC Bank Ltd')
    expect(r.holdings[0].weightPct).toBeCloseTo(75, 4)
  })
  it('returns null for unusable payloads', () => {
    expect(normalizeUpstream({ nothing: true })).toBeNull()
    expect(normalizeUpstream([{ isin: 'bad', weight: 1 }])).toBeNull()
  })
})
