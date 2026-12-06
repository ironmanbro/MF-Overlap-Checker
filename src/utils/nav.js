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

const getJson = (u) =>
  fetch(u)
    .then((r) => (r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : null))
    .catch(() => null)

// Same-origin Worker proxy first (no CORS trouble, edge-cached); direct call as a fallback (e.g. local dev).
const once = async (code) => {
  const c = encodeURIComponent(code)
  const j = (await getJson(`/api/nav?schemeCode=${c}`)) || (await getJson(`https://api.mfapi.in/mf/${c}`))
  return returnsFromHistory(j && j.data)
}

// Retries once (the free API sometimes drops a request). Failures are not cached, so the next view tries again.
export function fetchNav(schemeCode) {
  if (cache.has(schemeCode)) return cache.get(schemeCode)
  const p = once(schemeCode)
    .then((r) => r || new Promise((res) => setTimeout(res, 1200)).then(() => once(schemeCode)))
    .then((r) => {
      if (!r) cache.delete(schemeCode)
      return r
    })
  cache.set(schemeCode, p)
  return p
}
