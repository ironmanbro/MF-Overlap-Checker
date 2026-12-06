// Cloudflare Worker (Workers + Static Assets): GET /api/holdings?schemeCode=122639&isin=INF...
//
// Tier-2 lookup. The app calls this only when /data/funds/<code>.json does not exist.
// It is OFF until you set these in Cloudflare (Pages > Settings > Variables and Secrets):
//   HOLDINGS_API_URL   upstream URL with {schemeCode} placeholder, e.g. https://host/path?scheme_code={schemeCode}
//   HOLDINGS_API_HOST  value for the x-rapidapi-host header (optional)
//   RAPIDAPI_KEY       secret, sent as x-rapidapi-key (never put it in the repo or the browser)
// Without them the function answers 404 and the app falls back to file upload.
//
// The upstream response shape is not guaranteed, so normalizeUpstream() accepts several
// common field names and rejects anything it cannot read. Verify one fund by hand against
// the AMC's own file before relying on this tier.

const CACHE_SECONDS = 30 * 24 * 60 * 60 // 30 days; disclosures change monthly
const EQUITY_ISIN = /^IN(?!F)[A-Z0-9]{5}01[A-Z0-9]{3}$/

const pick = (o, keys) => {
  for (const k of keys) if (o && o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k]
  return undefined
}

function findArray(json) {
  if (Array.isArray(json)) return json
  if (!json || typeof json !== 'object') return null
  for (const k of ['holdings', 'data', 'portfolio', 'stocks', 'equity', 'equity_holdings', 'result', 'results']) {
    const v = json[k]
    if (Array.isArray(v)) return v
    if (v && typeof v === 'object') {
      const inner = findArray(v)
      if (inner) return inner
    }
  }
  return null
}

/** Turn an unknown upstream payload into {holdings:[{stockName,isin,sector,weightPct}], asOfDate} or null. */
export function normalizeUpstream(json) {
  const arr = findArray(json)
  if (!arr) return null
  const merged = new Map()
  for (const row of arr) {
    const isin = String(pick(row, ['isin', 'ISIN', 'stock_isin', 'security_isin']) || '').trim().toUpperCase()
    const w = Number(String(pick(row, ['weightPct', 'weight_pct', 'weight', 'percentage', 'pct', 'holding_percentage', 'weight_pct', 'percent_nav', 'pct_nav', 'corpus_per', 'nav_pct']) ?? '').replace(/[%,\s]/g, ''))
    if (!EQUITY_ISIN.test(isin) || !Number.isFinite(w) || w <= 0) continue
    const prev = merged.get(isin)
    if (prev) prev.weightPct += w
    else
      merged.set(isin, {
        stockName: String(pick(row, ['stockName', 'stock_name', 'name', 'instrument_name', 'company', 'company_name', 'instrument']) || isin),
        isin,
        sector: String(pick(row, ['sector', 'sector_name', 'industry']) || ''),
        weightPct: w,
      })
  }
  const holdings = [...merged.values()]
  if (!holdings.length) return null
  const total = holdings.reduce((s, h) => s + h.weightPct, 0)
  const scale = total <= 1.5 ? 100 : 1 // fractions -> percent
  const sum = total * scale
  for (const h of holdings) h.weightPct = Math.round(((h.weightPct * scale) / sum) * 100 * 1e6) / 1e6 // rescale to 100
  holdings.sort((a, b) => b.weightPct - a.weightPct)
  const asOf = String(
    pick(json?.snapshot || {}, ['snapshot_date']) || pick(json, ['asOfDate', 'as_of', 'asOf', 'as_on_date', 'portfolio_date', 'date']) || '',
  )
  return { holdings, asOfDate: /^\d{4}-\d{2}-\d{2}/.test(asOf) ? asOf.slice(0, 10) : asOf }
}

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extra },
  })

// Best-effort daily cap on paid-quota calls. Counter lives in the edge cache of the data centre that serves the
// request, so it is per location, not global. Keep DAILY_UPSTREAM_CAP well under the plan's real limit.
export async function overDailyCap(cache, origin, env) {
  const cap = Number(env.DAILY_UPSTREAM_CAP || 40)
  const key = new Request(`${origin}/__cap/${new Date().toISOString().slice(0, 10)}`)
  const hit = await cache.match(key)
  const used = hit ? Number(await hit.text()) || 0 : 0
  if (used >= cap) return true
  await cache.put(key, new Response(String(used + 1), { headers: { 'cache-control': 'public, max-age=86400' } }))
  return false
}

export async function handleHoldings({ request, env, waitUntil }) {
  const url = new URL(request.url)
  const schemeCode = url.searchParams.get('schemeCode') || ''
  const isin = (url.searchParams.get('isin') || '').toUpperCase()
  if (!/^\d{4,8}$/.test(schemeCode)) return json({ error: 'schemeCode must be 4-8 digits' }, 400)
  if (isin && !/^INF[A-Z0-9]{9}$/.test(isin)) return json({ error: 'isin must look like INF...' }, 400)

  if (!env.HOLDINGS_API_URL || !env.RAPIDAPI_KEY) {
    return json({ error: 'Live lookup is not configured. Upload the AMC file instead.' }, 404)
  }

  const cache = caches.default
  const cacheKey = new Request(`${url.origin}/api/holdings?schemeCode=${schemeCode}`, { method: 'GET' })
  const hit = await cache.match(cacheKey)
  if (hit) return hit

  let upstreamUrl
  try {
    upstreamUrl = new URL(env.HOLDINGS_API_URL.replace('{schemeCode}', encodeURIComponent(schemeCode)).replace('{isin}', encodeURIComponent(isin)))
  } catch {
    return json({ error: 'HOLDINGS_API_URL is not a valid URL' }, 500)
  }
  if (await overDailyCap(cache, url.origin, env)) {
    return json({ error: 'Daily live-lookup limit reached. Upload the AMC file, or try tomorrow.' }, 429)
  }
  const headers = { 'X-RapidAPI-Key': env.RAPIDAPI_KEY, accept: 'application/json' }
  if (env.HOLDINGS_API_HOST) headers['X-RapidAPI-Host'] = env.HOLDINGS_API_HOST

  let res
  try {
    res = await fetch(upstreamUrl, { headers })
  } catch {
    return json({ error: 'Upstream request failed' }, 502)
  }
  if (res.status === 404) return json({ error: 'Scheme not found upstream' }, 404)
  if (!res.ok) return json({ error: `Upstream returned ${res.status}` }, 502)

  let payload
  try {
    payload = await res.json()
  } catch {
    return json({ error: 'Upstream sent invalid JSON' }, 502)
  }
  if (payload && 'snapshot' in payload && !payload.snapshot) {
    return json({ error: 'No portfolio snapshot upstream for this scheme' }, 404) // not cached
  }
  const norm = normalizeUpstream(payload)
  if (!norm) return json({ error: 'Upstream data had no usable equity holdings' }, 404)

  const body = {
    schemeCode,
    fundName: String(pick(payload, ['scheme_name', 'schemeName', 'fund_name', 'name']) || ''),
    amcName: String(pick(payload, ['amc', 'amc_name', 'fund_house']) || ''),
    asOfDate: norm.asOfDate,
    sourceUrl: 'Live holdings API (see Sources). Verify against the AMC disclosure.',
    holdings: norm.holdings,
  }
  const out = json(body, 200, { 'cache-control': `public, max-age=86400, s-maxage=${CACHE_SECONDS}` })
  const toCache = out.clone()
  const p = cache.put(cacheKey, toCache)
  if (typeof waitUntil === 'function') waitUntil(p)
  else await p
  return out
}

// GET /api/nav?schemeCode=119718 -> proxies the free NAV API (adds CORS-safe same-origin access) and caches 12h at the edge.
export async function handleNav({ request, waitUntil }) {
  const url = new URL(request.url)
  const code = url.searchParams.get('schemeCode') || ''
  if (!/^\d{4,8}$/.test(code)) return json({ error: 'schemeCode must be 4-8 digits' }, 400)
  const cache = caches.default
  const key = new Request(`${url.origin}/api/nav?schemeCode=${code}`)
  const hit = await cache.match(key)
  if (hit) return hit
  let res
  try {
    res = await fetch(`https://api.mfapi.in/mf/${code}`, { headers: { accept: 'application/json' } })
  } catch {
    return json({ error: 'NAV source unreachable' }, 502)
  }
  if (!res.ok) return json({ error: `NAV source returned ${res.status}` }, 502)
  const text = await res.text()
  try {
    if (!Array.isArray(JSON.parse(text).data)) throw new Error('no data')
  } catch {
    return json({ error: 'NAV source sent unusable data' }, 502)
  }
  const out = new Response(text, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600, s-maxage=43200' } })
  const p = cache.put(key, out.clone())
  if (typeof waitUntil === 'function') waitUntil(p)
  return out
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (url.pathname === '/api/holdings') {
      if (request.method !== 'GET') {
        return json({ error: 'Method not allowed' }, 405, { allow: 'GET' })
      }
      return handleHoldings({ request, env, waitUntil: (p) => ctx.waitUntil(p) })
    }
    if (url.pathname === '/api/nav') {
      if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405, { allow: 'GET' })
      return handleNav({ request, waitUntil: (p) => ctx.waitUntil(p) })
    }
    return env.ASSETS.fetch(request) // everything else: the built site
  },
}
