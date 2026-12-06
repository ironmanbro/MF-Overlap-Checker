import { shortFundName } from './names.js'
// Pure maths for the Mutual Fund Overlap Checker. No React, no I/O.
// Weights inside a normalised fund are in percent (sum = 100).
// Overlap matrix and allocations are decimals (0..1).

const ISIN_RE = /^IN[A-Z0-9]{10}$/

export function isValidIsin(isin) {
  return typeof isin === 'string' && ISIN_RE.test(isin.trim().toUpperCase())
}

/**
 * Clean one fund: drop rows with bad ISIN or non-positive weight, merge
 * duplicate ISINs (sum weights), rescale so weights add to exactly 100.
 * Matching is by ISIN only, never by stock name.
 */
export function normalizeFund(fund) {
  const merged = new Map()
  let skipped = 0
  for (const h of fund.holdings || []) {
    const isin = String(h.isin || '').trim().toUpperCase()
    const w = Number(h.weightPct)
    if (!isValidIsin(isin) || !Number.isFinite(w) || w <= 0) {
      skipped += 1
      continue
    }
    const prev = merged.get(isin)
    if (prev) prev.raw += w
    else
      merged.set(isin, {
        isin,
        stockName: String(h.stockName || isin).trim(),
        sector: String(h.sector || '').trim() || 'Unclassified',
        raw: w,
      })
  }
  const rawTotal = [...merged.values()].reduce((s, h) => s + h.raw, 0)
  const holdings = [...merged.values()]
    .map((h) => ({
      stockName: h.stockName,
      isin: h.isin,
      sector: h.sector,
      rawWeightPct: h.raw,
      weightPct: rawTotal > 0 ? (h.raw / rawTotal) * 100 : 0,
    }))
    .sort((a, b) => b.weightPct - a.weightPct)
  return {
    schemeCode: fund.schemeCode || '',
    fundName: fund.fundName || 'Unnamed fund',
    label: shortFundName(fund.fundName || 'Unnamed fund'),
    sourceLabel: fund.sourceLabel || '',
    amcName: fund.amcName || '',
    asOfDate: fund.asOfDate || '',
    sourceUrl: fund.sourceUrl || '',
    holdings,
    rawTotal,
    skippedRows: skipped,
  }
}

function weightMap(fund) {
  return new Map(fund.holdings.map((h) => [h.isin, h]))
}

/** Common ISINs of two normalised funds with min weight (percent), largest first. */
export function pairCommonStocks(a, b) {
  const mb = weightMap(b)
  const out = []
  for (const h of a.holdings) {
    const o = mb.get(h.isin)
    if (o) {
      out.push({
        isin: h.isin,
        stockName: h.stockName,
        sector: h.sector,
        weightA: h.weightPct,
        weightB: o.weightPct,
        minWeight: Math.min(h.weightPct, o.weightPct),
      })
    }
  }
  return out.sort((x, y) => y.minWeight - x.minWeight)
}

/** n x n overlap matrix in decimals. Diagonal = 1. O_ij = sum of min weights / 100. */
export function overlapMatrix(funds) {
  const n = funds.length
  const m = Array.from({ length: n }, () => Array(n).fill(0))
  for (let i = 0; i < n; i++) {
    m[i][i] = 1
    for (let j = i + 1; j < n; j++) {
      const sum = pairCommonStocks(funds[i], funds[j]).reduce((s, c) => s + c.minWeight, 0)
      m[i][j] = m[j][i] = sum / 100
    }
  }
  return m
}

/** Scale allocations (any non-negative numbers) to sum 1. Null if all zero. */
export function normalizeAllocation(alloc) {
  const clean = alloc.map((x) => (Number.isFinite(x) && x > 0 ? x : 0))
  const total = clean.reduce((s, x) => s + x, 0)
  if (total <= 0) return null
  return clean.map((x) => x / total)
}

/** N_eff = 1 / sum_ij(a_i a_j O_ij). Returns null if allocation is all zero. */
export function effectiveNumberOfFunds(alloc, O) {
  const a = normalizeAllocation(alloc)
  if (!a) return null
  let s = 0
  for (let i = 0; i < a.length; i++) for (let j = 0; j < a.length; j++) s += a[i] * a[j] * O[i][j]
  return s > 0 ? 1 / s : null
}

export function neffTakeaway(neff, nFunds) {
  if (neff == null) return 'Set at least one allocation above 0% to see the result.'
  return `Your ${nFunds} funds diversify roughly like ${neff.toFixed(1)} independent funds.`
}

/** Stocks held by >= minFunds funds. Average weight = mean over the funds that hold it. */
export function commonStocks(funds, minFunds = 3) {
  const byIsin = new Map()
  funds.forEach((f, idx) => {
    for (const h of f.holdings) {
      let e = byIsin.get(h.isin)
      if (!e) {
        e = { isin: h.isin, stockName: h.stockName, sectors: [], weights: Array(funds.length).fill(0), count: 0 }
        byIsin.set(h.isin, e)
      }
      e.weights[idx] = h.weightPct
      e.sectors.push(h.sector)
      e.count += 1
    }
  })
  return [...byIsin.values()]
    .filter((e) => e.count >= minFunds)
    .map((e) => ({
      isin: e.isin,
      stockName: e.stockName,
      sector: pickSector(e.sectors),
      weights: e.weights,
      count: e.count,
      avgWeight: e.weights.reduce((s, w) => s + w, 0) / e.count,
    }))
    .sort((a, b) => b.count - a.count || b.avgWeight - a.avgWeight)
}

function pickSector(list) {
  const tally = new Map()
  for (const s of list) tally.set(s, (tally.get(s) || 0) + 1)
  let best = 'Unclassified'
  let bestN = 0
  for (const [s, n] of tally) {
    if (s !== 'Unclassified' && n > bestN) {
      best = s
      bestN = n
    }
  }
  return best
}

/** Look-through: weight = sum_i a_i * rescaled weight in fund i (percent of whole portfolio). */
export function lookThrough(funds, alloc) {
  const a = normalizeAllocation(alloc)
  if (!a) return { stocks: [], sectors: [], allStocks: [] }
  const byIsin = new Map()
  funds.forEach((f, i) => {
    for (const h of f.holdings) {
      let e = byIsin.get(h.isin)
      if (!e) {
        e = { isin: h.isin, stockName: h.stockName, sectors: [], weight: 0 }
        byIsin.set(h.isin, e)
      }
      e.weight += a[i] * h.weightPct
      e.sectors.push(h.sector)
    }
  })
  const allStocks = [...byIsin.values()]
    .map((e) => ({ isin: e.isin, stockName: e.stockName, sector: pickSector(e.sectors), weight: e.weight }))
    .sort((x, y) => y.weight - x.weight)
  const sec = new Map()
  for (const s of allStocks) sec.set(s.sector, (sec.get(s.sector) || 0) + s.weight)
  const sectors = [...sec.entries()].map(([sector, weight]) => ({ sector, weight })).sort((x, y) => y.weight - x.weight)
  return { stocks: allStocks.slice(0, 15), sectors: sectors.slice(0, 5), allStocks, allSectors: sectors }
}

/** Top 3 overlapping stocks for a pair, for heatmap tooltips. */
export function topPairStocks(a, b, k = 3) {
  return pairCommonStocks(a, b).slice(0, k)
}

/** Auto-balance integer percent allocations to total exactly 100 (largest remainder). */
export function autoBalance(alloc) {
  const n = alloc.length
  const clean = alloc.map((x) => (Number.isFinite(x) && x > 0 ? x : 0))
  const total = clean.reduce((s, x) => s + x, 0)
  const target = total > 0 ? clean.map((x) => (x / total) * 100) : Array(n).fill(100 / n)
  const floors = target.map(Math.floor)
  let left = 100 - floors.reduce((s, x) => s + x, 0)
  const order = target.map((t, i) => [t - Math.floor(t), i]).sort((p, q) => q[0] - p[0])
  for (let k = 0; left > 0 && k < order.length; k++, left--) floors[order[k][1]] += 1
  return floors
}
