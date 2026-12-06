import { useEffect, useMemo, useRef } from 'react'
import { X } from 'lucide-react'
import { pairCommonStocks } from '../utils/overlapEngine.js'

const A_COLOR = '#0F172A'
const B_COLOR = '#059669'

export default function PairDrawer({ a, b, onClose }) {
  const closeRef = useRef(null)
  const rows = useMemo(() => (a && b ? pairCommonStocks(a, b) : []), [a, b]) // already sorted by min weight desc
  const total = rows.reduce((s, r) => s + r.minWeight, 0)
  const max = rows.reduce((m, r) => Math.max(m, r.weightA, r.weightB), 0) || 1

  useEffect(() => {
    if (!a) return
    closeRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [a, onClose])

  if (!a || !b) return null
  return (
    <div className="fixed inset-0 z-50 no-print">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} aria-hidden="true" />
      <aside role="dialog" aria-modal="true" aria-label={`Shared holdings: ${a.label} and ${b.label}`} className="absolute inset-y-0 right-0 flex w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-xl">
        <header className="flex items-start gap-3 border-b border-slate-200 p-4">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Pairwise drill-down</div>
            <h2 className="mt-1 text-base font-semibold text-slate-900">
              <span style={{ color: A_COLOR }}>{a.label}</span> <span className="text-slate-400">×</span> <span style={{ color: B_COLOR }}>{b.label}</span>
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              <span className="font-mono font-semibold text-slate-900">{total.toFixed(1)}%</span> overlap ·{' '}
              <span className="font-mono font-semibold text-slate-900">{rows.length}</span> shared ISINs, ranked by the smaller weight
            </p>
          </div>
          <button ref={closeRef} onClick={onClose} aria-label="Close drill-down" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100">
            <X size={18} />
          </button>
        </header>
        <div className="flex items-center gap-4 border-b border-slate-100 px-4 py-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-4 rounded-sm" style={{ background: A_COLOR }} />{a.label}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-4 rounded-sm" style={{ background: B_COLOR }} />{b.label}</span>
        </div>
        <ol className="flex-1 overflow-y-auto">
          {rows.length === 0 && <li className="p-4 text-sm text-slate-600">No shared ISINs between these two funds.</li>}
          {rows.map((r, i) => (
            <li key={r.isin} className="border-b border-slate-100 px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <div className="min-w-0 text-sm font-medium text-slate-900">
                  <span className="mr-2 font-mono text-xs text-slate-400">{String(i + 1).padStart(2, '0')}</span>
                  {r.stockName}
                </div>
                <div className="shrink-0 font-mono text-xs text-slate-600">min {r.minWeight.toFixed(2)}%</div>
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-500">{r.isin} · {r.sector}</div>
              {[[r.weightA, A_COLOR], [r.weightB, B_COLOR]].map(([w, c], k) => (
                <div key={k} className="mt-1.5 flex items-center gap-2">
                  <div className="h-2 flex-1 rounded-sm bg-slate-100">
                    <div className="h-2 rounded-sm" style={{ width: `${(w / max) * 100}%`, background: c }} />
                  </div>
                  <span className="w-14 text-right font-mono text-xs text-slate-700">{w.toFixed(2)}%</span>
                </div>
              ))}
            </li>
          ))}
        </ol>
      </aside>
    </div>
  )
}
