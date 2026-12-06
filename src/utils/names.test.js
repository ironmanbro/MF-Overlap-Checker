import { describe, expect, it } from 'vitest'
import { shortFundName } from './names.js'

describe('shortFundName', () => {
  it('drops plan, option and "Fund"', () => {
    expect(shortFundName('HDFC Flexi Cap Fund - Direct Plan - Growth')).toBe('HDFC Flexi Cap (Direct)')
    expect(shortFundName('Kotak Flexicap Fund')).toBe('Kotak Flexicap')
  })
  it('removes erstwhile names', () => {
    expect(shortFundName('ICICI Prudential Large Cap Fund (erstwhile Bluechip Fund) - Regular Plan - Growth')).toBe('ICICI Prudential Large Cap (Regular)')
  })
  it('never returns empty', () => {
    expect(shortFundName('')).toBe('Fund')
  })
})
