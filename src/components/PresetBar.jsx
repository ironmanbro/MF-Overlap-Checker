import { PRESETS } from '../data/presets.js'
import { Loader2 } from 'lucide-react'

export default function PresetBar({ active, loading, disabled, onPick }) {
  return (
    <div className="no-print">
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Case studies</div>
      <div role="group" aria-label="Case study presets" className="inline-flex max-w-full flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-0.5">
        {PRESETS.map((p) => {
          const on = active === p.id
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={on}
              disabled={disabled || !!loading}
              onClick={() => onPick(p)}
              title={p.blurb}
              className={`inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium disabled:cursor-wait ${on ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {loading === p.id && <Loader2 size={14} className="animate-spin" />}
              {p.label}
            </button>
          )
        })}
      </div>
      {active && <p className="mt-1.5 text-xs text-slate-600">{PRESETS.find((p) => p.id === active)?.blurb}</p>}
    </div>
  )
}
