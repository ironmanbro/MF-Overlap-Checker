import * as XLSX from 'xlsx'

// Builds the study workbook. Inputs are already-computed results from overlapEngine.
// Tabs: Holdings, Overlap_Matrix, Common_Stocks, Look_Through, Sources.

const r2 = (x) => Math.round(x * 100) / 100

export function buildWorkbook({ funds, alloc, matrix, common, minFunds, lookThrough, neff }) {
  const wb = XLSX.utils.book_new()
  const names = funds.map((f) => f.fundName)

  // Holdings (long format, rescaled weights)
  const holdings = [['Fund', 'AMC', 'As Of', 'Stock Name', 'ISIN', 'Sector', 'Raw % to NAV', 'Rescaled Weight %']]
  funds.forEach((f) => {
    f.holdings.forEach((h) =>
      holdings.push([f.fundName, f.amcName, f.asOfDate, h.stockName, h.isin, h.sector, r2(h.rawWeightPct), r2(h.weightPct)]),
    )
  })
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(holdings), 'Holdings')

  // Overlap matrix in percent
  const om = [['', ...names]]
  matrix.forEach((row, i) => om.push([names[i], ...row.map((v) => r2(v * 100))]))
  om.push([])
  om.push(['Allocation %', ...alloc.map((a) => r2(a * 100))])
  om.push(['Effective number of funds (N_eff)', neff == null ? 'n/a' : r2(neff)])
  om.push(['Note', 'Overlap = sum over common ISINs of min(weight in A, weight in B). Diagonal = 100%.'])
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(om), 'Overlap_Matrix')

  // Common stocks
  const cs = [['Stock Name', 'ISIN', 'Sector', ...names.map((n) => `Weight % - ${n}`), 'Funds Holding', 'Average Weight % (holders only)']]
  common.forEach((c) => cs.push([c.stockName, c.isin, c.sector, ...c.weights.map(r2), c.count, r2(c.avgWeight)]))
  cs.push([])
  cs.push([`Stocks held by ${minFunds} or more funds.`])
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cs), 'Common_Stocks')

  // Look-through
  const lt = [['Stock Name', 'ISIN', 'Sector', 'Look-Through Weight %']]
  lookThrough.allStocks.forEach((s) => lt.push([s.stockName, s.isin, s.sector, r2(s.weight)]))
  lt.push([])
  lt.push(['Sector', 'Look-Through Weight %'])
  ;(lookThrough.allSectors || []).forEach((s) => lt.push([s.sector, r2(s.weight)]))
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(lt), 'Look_Through')

  // Sources
  const src = [['Fund', 'AMC', 'As Of', 'Source URL']]
  funds.forEach((f) => src.push([f.fundName, f.amcName, f.asOfDate || 'NOT FOUND', f.sourceUrl || (f.sourceLabel ? `${f.sourceLabel} (verify against the AMC disclosure)` : 'NOT FOUND')]))
  src.push([])
  src.push(['Educational portfolio analytics only. Not investment advice. No buy, sell, switch or hold view is expressed.'])
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(src), 'Sources')

  return wb
}

export function exportWorkbook(args, filename = 'MF_Overlap_Study.xlsx') {
  XLSX.writeFile(buildWorkbook(args), filename)
}
