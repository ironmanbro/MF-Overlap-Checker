import { useState } from 'react'
import { heatColor } from './Heatmap.jsx'

const short = (s, n = 26) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

export default function NetworkMap({ funds, matrix }) {
  const [threshold, setThreshold] = useState(20)
  const n = funds.length
  const W = 760
  const H = 440
  const cx = W / 2
  const cy = H / 2 + 5
  const R = 150
  const pos = funds.map((_, k) => {
    const ang = -Math.PI / 2 + (2 * Math.PI * k) / n
    return { x: cx + R * Math.cos(ang), y: cy + R * Math.sin(ang), ang }
  })

  const edges = []
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) if (matrix[i][j] * 100 >= threshold) edges.push({ i, j, v: matrix[i][j] })

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-xl mx-auto" role="img" aria-label="Fund overlap network">
        {edges.map(({ i, j, v }) => {
          const mx = (pos[i].x + pos[j].x) / 2
          const my = (pos[i].y + pos[j].y) / 2
          return (
            <g key={`${i}-${j}`}>
              <line
                x1={pos[i].x}
                y1={pos[i].y}
                x2={pos[j].x}
                y2={pos[j].y}
                stroke={heatColor(Math.max(v, 0.25))}
                strokeOpacity="0.85"
                strokeWidth={1 + v * 16}
                strokeLinecap="round"
              >
                <title>{`${funds[i].fundName} × ${funds[j].fundName}: ${(v * 100).toFixed(1)}%`}</title>
              </line>
              <rect x={mx - 20} y={my - 9} width="40" height="18" rx="4" fill="white" fillOpacity="0.9" />
              <text x={mx} y={my + 4} fontSize="13" textAnchor="middle" fill="#431407" fontWeight="600">
                {(v * 100).toFixed(0)}%
              </text>
            </g>
          )
        })}
        {pos.map((p, k) => {
          const lx = p.x + Math.cos(p.ang) * 34
          const ly = p.y + Math.sin(p.ang) * 34
          const anchor = Math.cos(p.ang) > 0.3 ? 'start' : Math.cos(p.ang) < -0.3 ? 'end' : 'middle'
          return (
            <g key={k}>
              <circle cx={p.x} cy={p.y} r="22" fill="#0f172a" />
              <text x={p.x} y={p.y + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill="white">
                {k + 1}
              </text>
              <text x={lx} y={ly + 4} textAnchor={anchor} fontSize="14" fill="#334155">
                {short(funds[k].label)}
              </text>
            </g>
          )
        })}
      </svg>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-600">
        <label htmlFor="thr" className="font-medium">
          Hide edges below
        </label>
        <input
          id="thr"
          type="range"
          min="0"
          max="100"
          value={threshold}
          onChange={(e) => setThreshold(Number(e.target.value))}
          className="h-8 w-48 accent-orange-600"
        />
        <span className="tabular-nums w-10">{threshold}%</span>
        <span className="text-slate-600">
          Showing {edges.length} of {(n * (n - 1)) / 2} links. Thicker line = more overlap.
        </span>
      </div>
    </div>
  )
}
