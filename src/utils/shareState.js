// Share link / last-session state: scheme codes (and % allocation) of the chosen funds.
// Uploaded files cannot be shared by link, so only funds that came from search are saved.
export function encodeState(slots, alloc) {
  const codes = []
  const pcts = []
  slots.forEach((f, i) => {
    if (f && f.schemeCode && !f.isSample) {
      codes.push(f.schemeCode)
      pcts.push(Math.round(alloc[i] ?? 0))
    }
  })
  if (!codes.length) return ''
  return `f=${codes.join('.')}&a=${pcts.join('.')}`
}

export function decodeState(qs) {
  const p = new URLSearchParams(String(qs || '').replace(/^\?/, ''))
  const codes = (p.get('f') || '').split('.').filter((c) => /^\d{4,8}$/.test(c)).slice(0, 5)
  const pcts = (p.get('a') || '').split('.').map((x) => Number(x))
  return { codes, alloc: codes.map((_, i) => (Number.isFinite(pcts[i]) && pcts[i] >= 0 && pcts[i] <= 100 ? pcts[i] : 20)) }
}
