import { useState } from 'react'
import { topPairStocks } from '../utils/overlapEngine.js'

const short = (s, n = 18) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

// Diverging-to-warm ramp: low overlap emerald-100, mid amber #F59E0B, high crimson #DC2626. v in 0..1, 0.8+ is full crimson.
const STOPS = [
  [209, 250, 229], // emerald-100
  [245, 158, 11], // amber
  [220, 38, 38], // crimson
]
export function heatColor(v) {
  const t = Math.max(0, Math.min(1, v / 0.8)) * 2
  const k = Math.min(1, Math.floor(t))
  const f = t - k
  const c = STOPS[k].map((x, i) => Math.round(x + (STOPS[k + 1][i] - x) * f))
  return `rgb(${c[0]},${c[1]},${c[2]})`
}
const lum = (rgb) => {
  const [r, g, b] = rgb.match(/\d+/g).map((x) => {
    const c = Number(x) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
// Label colour with the better contrast on the cell.
export const heatText = (v) => {
  const L = lum(heatColor(v))
  return (1.05) / (L + 0.05) >= (L + 0.05) / 0.06 ? '#ffffff' : '#431407'
}

export default function Heatmap({ funds, matrix, onSelect }) {
  const [active, setActive] = useState(null) // {i,j}
  const n = funds.length
  const cell = 76
  const left = 130
  const top = 110
  const w = left + n * cell + 80
  const h = top + n * cell + 10

  const tip =
    active && active.i !== active.j
      ? { a: funds[active.i], b: funds[active.j], v: matrix[active.i][active.j], top: topPairStocks(funds[active.i], funds[active.j]) }
      : null

  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full max-w-xl mx-auto" role="img" aria-label="Pairwise overlap heatmap">
        {funds.map((f, k) => (
          <g key={'c' + k}>
            <text
              x={left + k * cell + cell / 2}
              y={top - 8}
              fontSize="10"
              textAnchor="start"
              transform={`rotate(-40 ${left + k * cell + cell / 2} ${top - 8})`}
              fill="#334155"
            >
              {short(f.label, 24)}
            </text>
            <text x={left - 8} y={top + k * cell + cell / 2 + 3} fontSize="10" textAnchor="end" fill="#334155">
              {short(f.label, 24)}
            </text>
          </g>
        ))}
        {matrix.map((row, i) =>
          row.map((v, j) => {
            const isActive = active && active.i === i && active.j === j
            const self = i === j
            return (
              <g
                tabIndex={0}
                role="button"
                aria-label={self ? `${funds[i].label} with itself, 100%` : `${funds[i].label} and ${funds[j].label}: ${(v * 100).toFixed(1)}% overlap. Open details`}
                onFocus={() => setActive({ i, j })}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setActive({ i, j }), !self && onSelect && onSelect(i, j))}
                key={`${i}-${j}`}
                onMouseEnter={() => setActive({ i, j })}
                onMouseLeave={() => setActive(null)}
                onClick={() => {
                  setActive({ i, j })
                  if (!self && onSelect) onSelect(i, j)
                }}
                style={{ cursor: self ? 'default' : 'pointer' }}
              >
                <rect
                  x={left + j * cell}
                  y={top + i * cell}
                  width={cell - 2}
                  height={cell - 2}
                  rx="4"
                  fill={self ? '#E2E8F0' : heatColor(v)}
                  stroke={isActive ? '#0f172a' : 'white'}
                  strokeWidth={isActive ? 2 : 1}
                />
                <text
                  x={left + j * cell + (cell - 2) / 2}
                  y={top + i * cell + (cell - 2) / 2 + 4}
                  fontSize="13"
                  fontWeight="600"
                  textAnchor="middle"
                  fill={self ? '#475569' : heatText(v)}
                >
                  {self ? 'same' : `${(v * 100).toFixed(1)}%`}
                </text>
                <title>{`${funds[i].fundName} × ${funds[j].fundName}: ${(v * 100).toFixed(1)}%`}</title>
              </g>
            )
          }),
        )}
      </svg>
      <div className="mt-2 min-h-[5.5rem] rounded-lg border border-slate-200 bg-white p-3 text-sm" aria-live="polite">
        {tip ? (
          <>
            <div className="font-semibold text-slate-800">
              {tip.a.fundName} × {tip.b.fundName}: {(tip.v * 100).toFixed(1)}% overlap
            </div>
            {tip.top.length ? (
              <ol className="mt-1 list-decimal pl-5 text-slate-600">
                {tip.top.map((s) => (
                  <li key={s.isin}>
                    {s.stockName} — counts {s.minWeight.toFixed(2)}% (A {s.weightA.toFixed(2)}%, B {s.weightB.toFixed(2)}%)
                  </li>
                ))}
              </ol>
            ) : (
              <div className="text-slate-600">No common stocks.</div>
            )}
          </>
        ) : (
          <div className="text-slate-600">
            {active ? 'A fund compared with itself is always 100%.' : 'Hover for the top 3 overlapping stocks. Click any off-diagonal cell to open every shared ISIN for that pair.'}
          </div>
        )}
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs text-slate-600">
        <span>0%</span>
        <div className="h-2 w-40 rounded" style={{ background: `linear-gradient(to right, ${heatColor(0)}, ${heatColor(0.4)}, ${heatColor(0.8)})` }} />
        <span>80%+</span>
        <span className="ml-3 inline-flex items-center gap-1"><span className="inline-block h-3 w-3 rounded bg-slate-200" /> same fund</span>
      </div>
    </div>
  )
}
