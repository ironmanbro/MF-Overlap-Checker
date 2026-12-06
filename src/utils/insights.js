// Pure helpers for the extra panels. All inputs are normalised funds (see overlapEngine.normalizeFund).
const sectorWeights = (f) => {
  const m = new Map()
  for (const h of f.holdings) m.set(h.sector, (m.get(h.sector) || 0) + h.weightPct)
  return m
}

/** Overlap of two funds by sector: sum of min(sector weight) / 100. */
export function sectorOverlap(a, b) {
  const wa = sectorWeights(a)
  const wb = sectorWeights(b)
  let s = 0
  for (const [k, v] of wa) if (wb.has(k)) s += Math.min(v, wb.get(k))
  return s / 100
}

export function sectorMatrix(funds) {
  return funds.map((a) => funds.map((b) => sectorOverlap(a, b)))
}

/** Share of the whole portfolio held in the top 1, 5 and 10 stocks. lt = lookThrough() result. */
export function concentration(allStocks) {
  const w = allStocks.map((s) => s.weight)
  const sum = w.reduce((x, y) => x + y, 0) || 1
  const top = (n) => (w.slice(0, n).reduce((x, y) => x + y, 0) / sum) * 100
  return { top1: top(1), top5: top(5), top10: top(10), count: w.length }
}

/** Which funds hold stocks matching the query (name or ISIN). */
export function stockHolders(funds, query) {
  const q = String(query || '').trim().toLowerCase()
  if (q.length < 2) return []
  const out = new Map()
  funds.forEach((f, i) => {
    for (const h of f.holdings) {
      if (!(h.stockName.toLowerCase().includes(q) || h.isin.toLowerCase() === q)) continue
      const e = out.get(h.isin) || { isin: h.isin, stockName: h.stockName, sector: h.sector, by: [] }
      e.by.push({ fund: i, weight: h.weightPct })
      out.set(h.isin, e)
    }
  })
  return [...out.values()].sort((a, b) => b.by.length - a.by.length).slice(0, 12)
}

/** Month-on-month change. prev/cur: [{isin, stockName, weightPct}] (rescaled to 100). */
export function diffHoldings(prev, cur, k = 5) {
  const p = new Map(prev.map((h) => [h.isin, h]))
  const c = new Map(cur.map((h) => [h.isin, h]))
  const added = cur.filter((h) => !p.has(h.isin)).sort((a, b) => b.weightPct - a.weightPct)
  const dropped = prev.filter((h) => !c.has(h.isin)).sort((a, b) => b.weightPct - a.weightPct)
  const moved = cur
    .filter((h) => p.has(h.isin))
    .map((h) => ({ ...h, delta: h.weightPct - p.get(h.isin).weightPct }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
  return { added: added.slice(0, k), dropped: dropped.slice(0, k), moved: moved.slice(0, k), nAdded: added.length, nDropped: dropped.length }
}
