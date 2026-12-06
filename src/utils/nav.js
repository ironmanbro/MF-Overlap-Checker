// NAV and trailing returns from the free public NAV API (https://www.mfapi.in/). Past performance only.
const cache = new Map()

const parseDate = (s) => {
  const [d, m, y] = String(s).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

/** data: [{date:'dd-mm-yyyy', nav:'123.4'}] newest first. Returns {nav, navDate, r1, r3, r5} (r = % per year, null if too young). */
export function returnsFromHistory(data) {
  if (!Array.isArray(data) || data.length === 0) return null
  const latest = data[0]
  const nav = Number(latest.nav)
  const end = parseDate(latest.date)
  if (!Number.isFinite(nav) || nav <= 0 || Number.isNaN(end.getTime())) return null
  const at = (years) => {
    const target = new Date(Date.UTC(end.getUTCFullYear() - years, end.getUTCMonth(), end.getUTCDate()))
    const oldest = parseDate(data[data.length - 1].date)
    if (oldest > target) return null // fund younger than the window
    const row = data.find((r) => parseDate(r.date) <= target)
    const v = row ? Number(row.nav) : NaN
    if (!(v > 0)) return null
    return years === 1 ? (nav / v - 1) * 100 : (Math.pow(nav / v, 1 / years) - 1) * 100
  }
  return { nav, navDate: latest.date, r1: at(1), r3: at(3), r5: at(5) }
}

export async function fetchNav(schemeCode) {
  if (cache.has(schemeCode)) return cache.get(schemeCode)
  const p = fetch(`https://api.mfapi.in/mf/${encodeURIComponent(schemeCode)}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => returnsFromHistory(j && j.data))
    .catch(() => null)
  cache.set(schemeCode, p)
  return p
}
