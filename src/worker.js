// Cloudflare Worker entry (Workers + Static Assets).
// /api/holdings runs the Tier-2 lookup (env.HOLDINGS_API_URL + env.RAPIDAPI_KEY, weights rescaled to 100%,
// cached at the edge for 30 days). Every other request is served from the built site in ./dist.
// The lookup logic lives in functions/api/holdings.js so there is one copy (it also works as a Pages Function).
import { onRequestGet } from '../functions/api/holdings.js'

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (url.pathname === '/api/holdings') {
      if (request.method !== 'GET') {
        return new Response(JSON.stringify({ error: 'Method not allowed' }), {
          status: 405,
          headers: { 'content-type': 'application/json; charset=utf-8', allow: 'GET' },
        })
      }
      return onRequestGet({ request, env, waitUntil: (p) => ctx.waitUntil(p) })
    }
    return env.ASSETS.fetch(request)
  },
}
