import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { normalizeFund, overlapMatrix } from '../utils/overlapEngine.js'
import { sectorMatrix, concentration, stockHolders, diffHoldings } from '../utils/insights.js'

const fmt = (x, d = 1) => `${x.toFixed(d)}%`
const rowsToHoldings = (rows) => rows.map(([isin, stockName, weightPct, sector]) => ({ isin, stockName, weightPct, sector }))

export function Tip({ text }) {
  return (
    <span className="group relative ml-1 inline-block align-middle">
      <span tabIndex={0} role="img" aria-label={text} className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-600">?</span>
      <span className="pointer-events-none absolute left-1/2 top-5 z-30 hidden w-56 -translate-x-1/2 rounded-lg bg-slate-900 p-2 text-xs font-normal text-white shadow-lg group-hover:block group-focus-within:block">{text}</span>
    </span>
  )
}

export function StockSearch({ funds }) {
  const [q, setQ] = useState('')
  const res = useMemo(() => stockHolders(funds, q), [funds, q])
  return (
    <div>
      <label className="relative block">
        <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder='Stock name or ISIN, e.g. "infosys"' aria-label="Search a stock across your funds" className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm" />
      </label>
      {q.trim().length >= 2 && (
        <div className="mt-2 space-y-2 text-sm">
          {res.length === 0 && <p className="text-slate-500">None of your funds hold a stock matching “{q}”.</p>}
          {res.map((r) => (
            <div key={r.isin} className="rounded-lg border border-slate-200 p-2">
              <div className="font-medium text-slate-800">{r.stockName} <span className="text-xs font-normal text-slate-500">{r.isin} · {r.sector}</span></div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {funds.map((f, i) => {
                  const b = r.by.find((x) => x.fund === i)
                  return (
                    <span key={i} className={`rounded-full px-2 py-0.5 text-xs ${b ? 'bg-orange-100 text-orange-900' : 'bg-slate-100 text-slate-400'}`}>
                      {f.label}: {b ? fmt(b.weight, 2) : 'not held'}
                    </span>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function SectorOverlap({ funds }) {
  const m = useMemo(() => sectorMatrix(funds), [funds])
  const pairs = []
  for (let i = 0; i < funds.length; i++) for (let j = i + 1; j < funds.length; j++) pairs.push({ i, j, v: m[i][j] })
  pairs.sort((a, b) => b.v - a.v)
  return (
    <ul className="space-y-1.5 text-sm">
      {pairs.map((p) => (
        <li key={`${p.i}-${p.j}`} className="flex items-center gap-2">
          <span className="w-2/5 truncate text-slate-700" title={`${funds[p.i].label} × ${funds[p.j].label}`}>{funds[p.i].label} × {funds[p.j].label}</span>
          <span className="h-2 flex-1 rounded bg-slate-100"><span className="block h-2 rounded bg-orange-500" style={{ width: `${Math.min(100, p.v * 100)}%` }} /></span>
          <span className="w-12 text-right tabular-nums">{fmt(p.v * 100)}</span>
        </li>
      ))}
    </ul>
  )
}

export function Concentration({ lt }) {
  const c = concentration(lt.allStocks)
  const flag = c.top10 >= 50
  return (
    <div className="grid grid-cols-3 gap-3 text-center">
      {[['Top stock', c.top1], ['Top 5', c.top5], ['Top 10', c.top10]].map(([k, v]) => (
        <div key={k} className="rounded-lg bg-slate-50 p-3">
          <div className="text-2xl font-semibold tabular-nums text-slate-900">{fmt(v)}</div>
          <div className="text-xs text-slate-500">{k}</div>
        </div>
      ))}
      <p className="col-span-3 text-left text-xs text-slate-500">
        Share of your whole equity portfolio in its biggest stocks, across {c.count} stocks. {flag ? 'More than half sits in 10 stocks.' : 'Under half sits in 10 stocks.'} A fact about holdings, not advice.
      </p>
    </div>
  )
}

const hist = new Map()
const loadHist = (code) => {
  if (!hist.has(code)) {
    hist.set(
      code,
      fetch(`/data/history/${code}.json`)
        .then((r) => (r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : null))
        .catch(() => null),
    )
  }
  return hist.get(code)
}

export function MonthChange({ funds, codes }) {
  const [data, setData] = useState(null)
  const key = codes.join(',')
  useEffect(() => {
    let live = true
    Promise.all(codes.map((c) => (c ? loadHist(c) : null))).then((r) => live && setData(r))
    return () => {
      live = false
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!data) return <p className="text-sm text-slate-500">Loading…</p>
  const months = [...new Set(data.flatMap((d) => (d ? Object.keys(d) : [])))].sort()
  if (months.length < 2) {
    return <p className="text-sm text-slate-500">History so far: {months.join(', ') || 'none'}. Changes appear after the next monthly refresh adds a second month.</p>
  }
  const [pm, cm] = months.slice(-2)
  const series = months.map((m) => {
    const fs = data.map((d, i) => (d && d[m] ? normalizeFund({ fundName: funds[i].fundName, holdings: rowsToHoldings(d[m]) }) : null))
    if (fs.some((f) => !f)) return { m, v: null }
    const mat = overlapMatrix(fs)
    let s = 0, n = 0
    for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) (s += mat[i][j]), n++
    return { m, v: n ? (s / n) * 100 : null }
  })
  return (
    <div className="space-y-3 text-sm">
      {series.filter((x) => x.v != null).length > 1 && (
        <div>
          <div className="mb-1 font-medium text-slate-700">Average pairwise overlap by month</div>
          <div className="flex flex-wrap gap-3">{series.filter((x) => x.v != null).map((x) => <span key={x.m} className="rounded bg-slate-100 px-2 py-1 tabular-nums">{x.m}: {fmt(x.v)}</span>)}</div>
        </div>
      )}
      {funds.map((f, i) => {
        const d = data[i]
        if (!d || !d[pm] || !d[cm]) return <div key={i} className="text-slate-500">{f.label}: no history for both months.</div>
        const df = diffHoldings(normalizeFund({ holdings: rowsToHoldings(d[pm]) }).holdings, normalizeFund({ holdings: rowsToHoldings(d[cm]) }).holdings, 4)
        return (
          <div key={i} className="rounded-lg border border-slate-200 p-2">
            <div className="font-medium text-slate-800">{f.label} <span className="text-xs font-normal text-slate-500">{pm} → {cm}</span></div>
            <div className="mt-1 grid gap-2 text-xs sm:grid-cols-3">
              <div><b>Added ({df.nAdded})</b>{df.added.map((h) => <div key={h.isin}>{h.stockName} {fmt(h.weightPct, 2)}</div>)}</div>
              <div><b>Dropped ({df.nDropped})</b>{df.dropped.map((h) => <div key={h.isin}>{h.stockName} (was {fmt(h.weightPct, 2)})</div>)}</div>
              <div><b>Biggest moves</b>{df.moved.map((h) => <div key={h.isin}>{h.stockName} {h.delta >= 0 ? '+' : ''}{h.delta.toFixed(2)} pts</div>)}</div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
