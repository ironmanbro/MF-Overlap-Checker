// Fund search and 3-tier holdings resolution.
//   Tier 1: static file  /data/funds/<schemeCode>.json   (built by scripts/parse_amc_excel.py)
//   Tier 2: edge function /api/holdings?schemeCode=...   (optional, needs Cloudflare env vars)
//   Tier 3: nothing found -> the UI asks the user to upload the AMC file.

let masterPromise = null

export function loadSchemesMaster() {
  if (!masterPromise) {
    masterPromise = fetch('/data/schemes_master.json')
      .then((r) => {
        if (!r.ok) throw new Error(`schemes_master.json: HTTP ${r.status}`)
        return r.json()
      })
      .then((j) => {
        if (!j || !Array.isArray(j.schemes)) throw new Error('schemes_master.json has an unexpected shape')
        return j
      })
      .catch((e) => {
        masterPromise = null // allow retry
        throw e
      })
  }
  return masterPromise
}

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()

/** Every typed word must appear in "name amc plan category". Direct plans first. */
export function searchSchemes(schemes, query, limit = 8) {
  const tokens = norm(query).split(' ').filter(Boolean)
  if (tokens.length === 0) return []
  const out = []
  for (const s of schemes) {
    const hay = s._hay || (s._hay = norm(`${s.name} ${s.amc} ${s.plan} ${s.category}`))
    if (tokens.every((t) => hay.includes(t))) {
      out.push(s)
      if (out.length >= 400) break
    }
  }
  out.sort((a, b) => (a.plan === b.plan ? a.name.length - b.name.length : a.plan === 'Direct' ? -1 : 1))
  return out.slice(0, limit)
}

async function fetchJson(url) {
  const r = await fetch(url, { headers: { accept: 'application/json' } })
  if (!r.ok) return null
  const type = r.headers.get('content-type') || ''
  if (!type.includes('json')) return null // dev servers and SPA hosts return index.html for missing files
  try {
    return await r.json()
  } catch {
    return null
  }
}

// Tier 2 is on unless VITE_ENABLE_EDGE_API is set to 'false' at build time.
const EDGE_API = import.meta.env?.VITE_ENABLE_EDGE_API !== 'false'

const validFund = (j) => j && Array.isArray(j.holdings) && j.holdings.length > 0

/**
 * @returns {Promise<{tier:1|2|3, fund:object}>}
 * tier 3 returns a fund with empty holdings so the user can upload a file.
 */
export async function resolveHoldings(scheme) {
  const base = {
    schemeCode: scheme.schemeCode,
    fundName: `${scheme.name} - ${scheme.plan} Plan - Growth`,
    amcName: scheme.amc,
    asOfDate: '',
    sourceUrl: '',
    holdings: [],
  }
  const t1 = await fetchJson(`/data/funds/${encodeURIComponent(scheme.schemeCode)}.json`)
  if (validFund(t1)) return { tier: 1, fund: { ...base, ...t1 } }

  if (!EDGE_API) return { tier: 3, fund: base }
  const q = new URLSearchParams({ schemeCode: scheme.schemeCode })
  if (scheme.isin) q.set('isin', scheme.isin)
  const t2 = await fetchJson(`/api/holdings?${q}`).catch(() => null)
  if (validFund(t2))
    return {
      tier: 2,
      // Keep our own name (it carries Direct/Regular) and AMC; take only data from the API.
      fund: { ...base, asOfDate: t2.asOfDate || '', holdings: t2.holdings, sourceUrl: '', sourceLabel: 'Live holdings API' },
    }

  return { tier: 3, fund: base }
}
