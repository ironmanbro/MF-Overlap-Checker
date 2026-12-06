// Plain-language summary of the most-overlapping pair. Facts only, no advice.
export function overlapVerdict(funds, matrix) {
  if (!funds || funds.length < 2 || !matrix) return null
  let best = null
  for (let i = 0; i < funds.length; i++)
    for (let j = i + 1; j < funds.length; j++) if (!best || matrix[i][j] > best.v) best = { i, j, v: matrix[i][j] }
  const a = new Set(funds[best.i].holdings.map((h) => h.isin))
  const common = funds[best.j].holdings.filter((h) => a.has(h.isin)).length
  const pct = Math.round(best.v * 100)
  const level = pct >= 60 ? 'high' : pct >= 30 ? 'moderate' : 'low'
  const lead = { high: 'High overlap', moderate: 'Moderate overlap', low: 'Low overlap' }[level]
  const tail = {
    high: 'These two hold mostly the same stocks.',
    moderate: 'These two share a fair part of their portfolio.',
    low: 'These two hold mostly different stocks.',
  }[level]
  return {
    level,
    pct,
    text: `${lead}: ${funds[best.i].label} and ${funds[best.j].label} share ${pct}% of their holdings (${common} common stocks). ${tail}`,
  }
}
