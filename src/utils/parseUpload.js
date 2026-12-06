import * as XLSX from 'xlsx'

// Parse an AMC monthly-portfolio .xlsx / .xls / .csv into equity holdings.
// AMC files have title rows above the header, so the header row is auto-detected.
// Only equity-share ISINs are kept (IN + issuer code + security code 01, not INF fund units); debt, cash, MF units
// and derivatives are skipped and counted.

const norm = (v) => String(v ?? '').toLowerCase().replace(/\s+/g, ' ').trim()

const COL_MATCHERS = {
  isin: (h) => /\bisin\b/.test(h),
  stockName: (h) => /(name of the instrument|name of instrument|instrument|security|company|stock|issuer|name)/.test(h) && !/isin/.test(h),
  sector: (h) => /(sector|industry|rating)/.test(h),
  weight: (h) => /(%.*(nav|aum)|(nav|aum).*%|% to net|net assets|% of|weight|holding %|% holding)/.test(h),
}

function findHeader(rows) {
  const limit = Math.min(rows.length, 80)
  for (let r = 0; r < limit; r++) {
    const cells = rows[r].map(norm)
    const isinCol = cells.findIndex((c) => COL_MATCHERS.isin(c))
    if (isinCol < 0) continue
    const weightCol = cells.findIndex((c) => COL_MATCHERS.weight(c))
    if (weightCol < 0) continue
    let nameCol = cells.findIndex((c, i) => i !== isinCol && COL_MATCHERS.stockName(c))
    if (nameCol < 0) nameCol = isinCol
    const sectorCol = cells.findIndex((c, i) => i !== isinCol && i !== nameCol && COL_MATCHERS.sector(c))
    return { row: r, isinCol, weightCol, nameCol, sectorCol }
  }
  return null
}

function isEquityIsin(isin) {
  return /^IN(?!F)[A-Z0-9]{5}01[A-Z0-9]{3}$/.test(isin)
}

function toNumber(v) {
  if (typeof v === 'number') return v
  const s = String(v ?? '').replace(/[%,\s]/g, '')
  if (s === '' || s === '-') return NaN
  return Number(s)
}

/**
 * @param {ArrayBuffer} buffer
 * @returns {{holdings:Array, skipped:number, sheet:string, scaledFromFraction:boolean}}
 * @throws Error with a user-readable message
 */
export function parseHoldingsFile(buffer) {
  let wb
  try {
    wb = XLSX.read(buffer, { type: 'array' })
  } catch {
    throw new Error('Could not read this file. Use an .xlsx, .xls or .csv file.')
  }
  for (const name of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: '' })
    const h = findHeader(rows)
    if (!h) continue
    const found = []
    let skipped = 0
    for (let r = h.row + 1; r < rows.length; r++) {
      const row = rows[r]
      const isin = String(row[h.isinCol] ?? '').trim().toUpperCase()
      const w = toNumber(row[h.weightCol])
      if (!isin && !Number.isFinite(w)) continue
      if (!isEquityIsin(isin) || !Number.isFinite(w) || w <= 0) {
        if (isin || Number.isFinite(w)) skipped += 1
        continue
      }
      found.push({
        stockName: String(row[h.nameCol] ?? '').trim() || isin,
        isin,
        sector: h.sectorCol >= 0 ? String(row[h.sectorCol] ?? '').trim() : '',
        weightPct: w,
      })
    }
    if (found.length === 0) continue
    // Some files store % to NAV as fractions (0.0523). Detect and convert.
    const total = found.reduce((s, x) => s + x.weightPct, 0)
    const fraction = total <= 1.5
    const holdings = fraction ? found.map((x) => ({ ...x, weightPct: x.weightPct * 100 })) : found
    return { holdings, skipped, sheet: name, scaledFromFraction: fraction }
  }
  throw new Error(
    'No holdings table found. The file needs columns for ISIN, stock name, sector and "% to NAV" (equity rows with valid ISINs).',
  )
}
