// Share link / last-session state: scheme codes with % allocation, as ?s=122639:20,118955:20
// Uploaded files cannot be shared by link, so only funds that came from search are saved.
export function encodeState(slots, alloc) {
  const parts = []
  slots.forEach((f, i) => {
    if (f && f.schemeCode && !f.isSample) parts.push(`${f.schemeCode}:${Math.round(alloc[i] ?? 0)}`)
  })
  return parts.length ? `s=${parts.join(',')}` : ''
}

const okPct = (x) => Number.isFinite(x) && x >= 0 && x <= 100

export function decodeState(qs) {
  const p = new URLSearchParams(String(qs || '').replace(/^\?/, ''))
  const codes = []
  const alloc = []
  if (p.has('s')) {
    for (const part of p.get('s').split(',')) {
      const [c, pct] = part.split(':')
      if (!/^\d{4,8}$/.test(c || '') || codes.length >= 5) continue
      codes.push(c)
      alloc.push(pct !== undefined && pct !== '' && okPct(Number(pct)) ? Number(pct) : 20)
    }
  } else {
    // Legacy links: ?f=code.code&a=pct.pct
    const legacy = (p.get('f') || '').split('.').filter((c) => /^\d{4,8}$/.test(c)).slice(0, 5)
    const pcts = (p.get('a') || '').split('.').map(Number)
    legacy.forEach((c, i) => {
      codes.push(c)
      alloc.push(okPct(pcts[i]) ? pcts[i] : 20)
    })
  }
  return { codes, alloc }
}
