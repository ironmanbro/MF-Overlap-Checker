import { describe, expect, it } from 'vitest'
import { asOfMismatch } from './asOf.js'

const f = (asOfDate, extra = {}) => ({ fundName: 'F' + asOfDate, asOfDate, holdings: [{}], ...extra })

describe('asOfMismatch', () => {
  it('is null when dates match', () => {
    expect(asOfMismatch([f('2026-10-31'), f('2026-10-31')])).toBeNull()
  })
  it('flags different dates', () => {
    const r = asOfMismatch([f('2026-10-31'), f('2026-09-30')])
    expect(r.dates).toEqual(['2026-09-30', '2026-10-31'])
    expect(r.latest).toBe('2026-10-31')
  })
  it('flags a missing date', () => {
    expect(asOfMismatch([f('2026-10-31'), f('')]).missing).toHaveLength(1)
  })
  it('ignores samples, empty slots and single funds', () => {
    expect(asOfMismatch([f('2026-10-31'), f('2025-01-01', { isSample: true })])).toBeNull()
    expect(asOfMismatch([f('2026-10-31'), null])).toBeNull()
  })
})
