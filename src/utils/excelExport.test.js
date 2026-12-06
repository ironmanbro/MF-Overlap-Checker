import { describe, it, expect } from 'vitest'
import * as XLSX from 'xlsx'
import { buildWorkbook } from './excelExport.js'
import { SAMPLE_FUNDS } from '../data/sampleFunds.js'
import { normalizeFund, overlapMatrix, commonStocks, lookThrough, effectiveNumberOfFunds } from './overlapEngine.js'

describe('buildWorkbook', () => {
  it('has the 5 required tabs with data', () => {
    const funds = SAMPLE_FUNDS.map(normalizeFund)
    const alloc = [0.2, 0.2, 0.2, 0.2, 0.2]
    const matrix = overlapMatrix(funds)
    const wb = buildWorkbook({
      funds, alloc, matrix, common: commonStocks(funds, 3), minFunds: 3,
      lookThrough: lookThrough(funds, alloc), neff: effectiveNumberOfFunds(alloc, matrix),
    })
    expect(wb.SheetNames).toEqual(['Holdings', 'Overlap_Matrix', 'Common_Stocks', 'Look_Through', 'Sources'])
    const rows = XLSX.utils.sheet_to_json(wb.Sheets.Sources, { header: 1 })
    expect(rows[1][2]).toBe('2026-10-31')
    expect(XLSX.utils.sheet_to_json(wb.Sheets.Holdings, { header: 1 }).length).toBeGreaterThan(80)
  })
})
