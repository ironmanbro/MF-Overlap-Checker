// Read a CAMS/KFintech CAS (text already extracted from the PDF). Runs only in the browser; nothing is uploaded.
const num = (s) => Number(String(s).replace(/,/g, ''))

/** Returns [{isin, value}] for each fund ISIN found, summed per ISIN, biggest first. */
export function parseCasText(text) {
  const t = String(text || '').replace(/\s+/g, ' ')
  const re = /ISIN:\s*(INF[A-Z0-9]{9})/g
  const marks = []
  let m
  while ((m = re.exec(t))) marks.push({ isin: m[1], at: m.index })
  const byIsin = new Map()
  marks.forEach((mk, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].at : t.length
    const chunk = t.slice(mk.at, end)
    const v = /Valuation[^:]*:\s*(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)/i.exec(chunk)
    if (!v) return
    byIsin.set(mk.isin, (byIsin.get(mk.isin) || 0) + num(v[1]))
  })
  return [...byIsin].map(([isin, value]) => ({ isin, value })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value)
}

/** Whole-number weights (sum 100) for the top n by value. */
export function allocFromValues(items, n = 5) {
  const top = items.slice(0, n)
  const tot = top.reduce((s, x) => s + x.value, 0)
  if (!tot) return []
  const raw = top.map((x) => (x.value / tot) * 100)
  const out = raw.map(Math.floor)
  let left = 100 - out.reduce((s, x) => s + x, 0)
  raw.map((r, i) => [r - out[i], i]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach(([, i]) => (out[i] += 1))
  return out
}

export async function pdfToText(file, password) {
  const pdfjs = await import('pdfjs-dist/build/pdf.mjs')
  const worker = (await import('pdfjs-dist/build/pdf.worker.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = worker
  const data = new Uint8Array(await file.arrayBuffer())
  const doc = await pdfjs.getDocument({ data, password: password || undefined }).promise
  let out = ''
  for (let p = 1; p <= doc.numPages; p++) {
    const c = await (await doc.getPage(p)).getTextContent()
    out += c.items.map((i) => i.str).join(' ') + '\n'
  }
  return out
}
