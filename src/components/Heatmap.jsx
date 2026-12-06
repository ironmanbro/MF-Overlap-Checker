import { useState } from 'react'
import { topPairStocks } from '../utils/overlapEngine.js'

const short = (s, n = 18) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

// soft amber -> deep orange/red. v in 0..1
export function heatColor(v) {
  const t = Math.max(0, Math.min(1, v / 0.8))
  const a = [254, 243, 199] // amber-100
  const b = [185, 28, 28] // red-700
  const c = a.map((x, i) => Math.round(x + (b[i] - x) * t))
  return `rgb(${c[0]},${c[1]},${c[2]})`
}

export default function Heatmap({ funds, matrix }) {
  const [active, setActive] = useState(null) // {i,j}
  const n = funds.length
  const cell = 76
  const left = 130
  const top = 110
  const w = left + n * cell + 10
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
              {short(f.fundName)}
            </text>
            <text x={left - 8} y={top + k * cell + cell / 2 + 3} fontSize="10" textAnchor="end" fill="#334155">
              {short(f.fundName, 20)}
            </text>
          </g>
        ))}
        {matrix.map((row, i) =>
          row.map((v, j) => {
            const isActive = active && active.i === i && active.j === j
            return (
              <g
                key={`${i}-${j}`}
                onMouseEnter={() => setActive({ i, j })}
                onMouseLeave={() => setActive(null)}
                onClick={() => setActive({ i, j })}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={left + j * cell}
                  y={top + i * cell}
                  width={cell - 2}
                  height={cell - 2}
                  rx="4"
                  fill={heatColor(v)}
                  stroke={isActive ? '#0f172a' : 'white'}
                  strokeWidth={isActive ? 2 : 1}
                />
                <text
                  x={left + j * cell + (cell - 2) / 2}
                  y={top + i * cell + (cell - 2) / 2 + 4}
                  fontSize="13"
                  fontWeight="600"
                  textAnchor="middle"
                  fill={v > 0.45 ? 'white' : '#7c2d12'}
                >
                  {(v * 100).toFixed(1)}%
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
              <div className="text-slate-500">No common stocks.</div>
            )}
          </>
        ) : (
          <div className="text-slate-500">
            {active ? 'A fund compared with itself is always 100%.' : 'Hover or tap a cell to see the top 3 overlapping stocks for that pair.'}
          </div>
        )}
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
        <span>0%</span>
        <div className="h-2 w-40 rounded" style={{ background: `linear-gradient(to right, ${heatColor(0)}, ${heatColor(0.4)}, ${heatColor(0.8)})` }} />
        <span>80%+</span>
      </div>
    </div>
  )
}
