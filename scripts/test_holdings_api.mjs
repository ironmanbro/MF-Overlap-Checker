// ONE verified test call for the Tier-2 API. Reads .env (RAPIDAPI_KEY, HOLDINGS_API_HOST, HOLDINGS_API_URL),
// fetches one scheme, runs the same normalizer the Cloudflare function uses, and prints a summary.
// Usage: node scripts/test_holdings_api.mjs 122639
import { readFileSync } from 'node:fs'
import { normalizeUpstream } from '../functions/api/holdings.js'

const env = Object.fromEntries(
  readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
)
for (const k of ['RAPIDAPI_KEY', 'HOLDINGS_API_URL']) if (!env[k]) throw new Error(`${k} missing in .env`)
const code = process.argv[2] || '122639'
const url = env.HOLDINGS_API_URL.replace('{schemeCode}', encodeURIComponent(code))
const headers = { 'x-rapidapi-key': env.RAPIDAPI_KEY, accept: 'application/json' }
if (env.HOLDINGS_API_HOST) headers['x-rapidapi-host'] = env.HOLDINGS_API_HOST
const res = await fetch(url, { headers })
console.log('HTTP', res.status)
const body = await res.json().catch(() => null)
const n = body && normalizeUpstream(body)
if (!n) {
  console.log('Could not normalize. Top-level keys:', body && Object.keys(body))
  process.exit(1)
}
const sum = n.holdings.reduce((s, h) => s + h.weightPct, 0)
console.log(`OK: ${n.holdings.length} equity holdings, weights sum ${sum.toFixed(2)}, as of ${n.asOfDate || 'unknown'}`)
console.log('Top 3:', n.holdings.slice(0, 3).map((h) => `${h.stockName} ${h.weightPct.toFixed(2)}%`).join('; '))
