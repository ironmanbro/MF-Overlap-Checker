// Executive KPIs derived from the engine output. Pure functions, no React.

/** Plain-English band for diversification score (0..100). */
export function diversificationBand(score) {
  if (score == null) return { key: 'none', verdict: 'Add allocation to score', color: '#64748B' }
  if (score >= 60) return { key: 'low', verdict: 'Largely independent holdings', color: '#059669' }
  if (score >= 40) return { key: 'mid', verdict: 'Meaningful overlap', color: '#F59E0B' }
  return { key: 'high', verdict: 'Heavily duplicated: behaves like fewer funds', color: '#DC2626' }
}

/** Amber (low concentration) to crimson (high) for a 0..1 intensity. */
export function riskColor(t) {
  const a = [245, 158, 11]
  const b = [220, 38, 38]
  const k = Math.max(0, Math.min(1, t))
  return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join(',')})`
}

export function computeKpis({ funds, neff, lt, common3 }) {
  const n = funds.length
  const score = neff != null && n > 0 ? (neff / n) * 100 : null
  const peak = lt?.allStocks?.[0] || null
  return {
    n,
    neff,
    score,
    band: diversificationBand(score),
    peak: peak ? { name: peak.stockName, weight: peak.weight, isin: peak.isin } : null,
    unique: lt?.allStocks?.length || 0,
    multi: common3 ?? 0,
  }
}
