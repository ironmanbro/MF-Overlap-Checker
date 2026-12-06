// Funds in one comparison should share an as-of date. Returns null when they do, else details for a warning.
export function asOfMismatch(funds) {
  const real = (funds || []).filter((f) => f && !f.isSample && f.holdings?.length)
  if (real.length < 2) return null
  const dates = real.map((f) => (f.asOfDate || '').slice(0, 10))
  const known = [...new Set(dates.filter(Boolean))].sort()
  const missing = real.filter((f, i) => !dates[i]).map((f) => f.fundName)
  if (known.length <= 1 && missing.length === 0) return null
  return { dates: known, missing, latest: known[known.length - 1] || '' }
}
