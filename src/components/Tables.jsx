import { useState } from 'react'

const pct = (x, d = 2) => (x > 0 ? x.toFixed(d) : '–')
const th = 'px-2 py-1.5 text-left text-xs font-semibold text-slate-600 whitespace-nowrap'
const td = 'px-2 py-1.5 text-sm text-slate-800'

const shortName = (s) => (s.length > 14 ? s.slice(0, 13) + '…' : s)

export function HoldingsView({ funds }) {
  const [sel, setSel] = useState(0)
  const idx = Math.min(sel, funds.length - 1)
  const f = funds[idx]
  const heldBy = new Map()
  funds.forEach((g) => g.holdings.forEach((h) => heldBy.set(h.isin, (heldBy.get(h.isin) || 0) + 1)))
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {funds.map((g, i) => (
          <button
            key={i}
            onClick={() => setSel(i)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${i === idx ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
          >
            {i + 1}. {shortName(g.fundName)}
          </button>
        ))}
      </div>
      <p className="mb-2 text-xs text-slate-500">
        {f.fundName} · {f.holdings.length} equity holdings · as of {f.asOfDate || 'NOT FOUND'}
        {f.skippedRows ? ` · ${f.skippedRows} rows skipped` : ''}. Weights rescaled so equity = 100%.
      </p>
      <div className="max-h-96 overflow-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full">
          <thead className="sticky top-0 bg-slate-100">
            <tr>
              <th className={th}>#</th>
              <th className={th}>Stock</th>
              <th className={th}>ISIN</th>
              <th className={th}>Sector</th>
              <th className={`${th} text-right`}>Weight %</th>
              {funds.length > 1 && <th className={`${th} text-right`}>Funds holding</th>}
            </tr>
          </thead>
          <tbody>
            {f.holdings.map((h, i) => (
              <tr key={h.isin} className="border-t border-slate-100">
                <td className={`${td} text-slate-400`}>{i + 1}</td>
                <td className={td}>{h.stockName}</td>
                <td className={`${td} font-mono text-xs`}>{h.isin}</td>
                <td className={td}>{h.sector}</td>
                <td className={`${td} text-right tabular-nums`}>{h.weightPct.toFixed(2)}</td>
                {funds.length > 1 && (
                  <td className={`${td} text-right tabular-nums ${heldBy.get(h.isin) > 1 ? 'font-semibold text-orange-700' : 'text-slate-400'}`}>
                    {heldBy.get(h.isin)} of {funds.length}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function CommonStocksTable({ funds, rows, minFunds, setMinFunds }) {
  const maxMin = Math.max(2, funds.length)
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <span>Show stocks held by at least</span>
        <select
          value={Math.min(minFunds, maxMin)}
          onChange={(e) => setMinFunds(Number(e.target.value))}
          className="rounded border border-slate-300 px-2 py-1 text-sm"
          aria-label="Minimum number of funds holding the stock"
        >
          {Array.from({ length: maxMin - 1 }, (_, i) => i + 2).map((n) => (
            <option key={n} value={n}>
              {n} funds
            </option>
          ))}
        </select>
        <span className="text-slate-500">· {rows.length} stocks. Average = mean weight over the funds that hold it.</span>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">No stock is held by that many funds.</p>
      ) : (
        <div className="max-h-96 overflow-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full">
            <thead className="sticky top-0 bg-slate-100">
              <tr>
                <th className={th}>Stock</th>
                <th className={th}>ISIN</th>
                <th className={th}>Sector</th>
                {funds.map((f, i) => (
                  <th key={i} className={`${th} text-right`} title={f.fundName}>
                    F{i + 1} %
                  </th>
                ))}
                <th className={`${th} text-right`}>Funds</th>
                <th className={`${th} text-right`}>Avg %</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.isin} className="border-t border-slate-100">
                  <td className={td}>{r.stockName}</td>
                  <td className={`${td} font-mono text-xs`}>{r.isin}</td>
                  <td className={td}>{r.sector}</td>
                  {r.weights.map((w, i) => (
                    <td key={i} className={`${td} text-right tabular-nums ${w > 0 ? '' : 'text-slate-300'}`}>
                      {pct(w)}
                    </td>
                  ))}
                  <td className={`${td} text-right tabular-nums font-semibold`}>{r.count}</td>
                  <td className={`${td} text-right tabular-nums`}>{r.avgWeight.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function Bar({ value, max, color }) {
  return (
    <div className="h-2 w-full rounded bg-slate-100">
      <div className="h-2 rounded" style={{ width: `${max > 0 ? (value / max) * 100 : 0}%`, background: color }} />
    </div>
  )
}

export function LookThroughView({ lt }) {
  const maxS = lt.stocks[0]?.weight || 0
  const maxSec = lt.sectors[0]?.weight || 0
  return (
    <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
      <div>
        <h4 className="mb-1 text-sm font-semibold text-slate-700">Top 15 stocks (look-through)</h4>
        <div className="rounded-lg border border-slate-200 bg-white">
          {lt.stocks.map((s, i) => (
            <div key={s.isin} className="grid grid-cols-[1.5rem_1fr_4rem] items-center gap-2 border-t border-slate-100 px-2 py-1.5 first:border-t-0">
              <span className="text-xs text-slate-400">{i + 1}</span>
              <div>
                <div className="text-sm text-slate-800">
                  {s.stockName} <span className="text-xs text-slate-400">· {s.sector}</span>
                </div>
                <Bar value={s.weight} max={maxS} color="#ea580c" />
              </div>
              <span className="text-right text-sm font-medium tabular-nums">{s.weight.toFixed(2)}%</span>
            </div>
          ))}
        </div>
      </div>
      <div>
        <h4 className="mb-1 text-sm font-semibold text-slate-700">Top 5 sectors</h4>
        <div className="rounded-lg border border-slate-200 bg-white">
          {lt.sectors.map((s, i) => (
            <div key={s.sector} className="grid grid-cols-[1fr_4rem] items-center gap-2 border-t border-slate-100 px-2 py-1.5 first:border-t-0">
              <div>
                <div className="text-sm text-slate-800">
                  {i + 1}. {s.sector}
                </div>
                <Bar value={s.weight} max={maxSec} color="#b45309" />
              </div>
              <span className="text-right text-sm font-medium tabular-nums">{s.weight.toFixed(2)}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
