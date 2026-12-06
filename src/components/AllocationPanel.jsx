import { Scale } from 'lucide-react'

// Sliders for the active funds. `items` = [{slot, name}] ; alloc is indexed by slot.
export default function AllocationPanel({ items, alloc, onChange, onAutoBalance }) {
  const total = items.reduce((s, it) => s + alloc[it.slot], 0)
  const ok = total === 100
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h3 className="font-semibold text-slate-800">Your allocation</h3>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ok ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}
          role="status"
        >
          Total {total}% {ok ? '✓' : total > 100 ? '(over 100%)' : '(under 100%)'}
        </span>
        <button
          onClick={onAutoBalance}
          className="ml-auto inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
        >
          <Scale size={14} /> Auto-Balance to 100%
        </button>
      </div>
      <div className="grid gap-3">
        {items.map((it) => (
          <label key={it.slot} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[14rem_1fr_3rem]">
            <span className="truncate text-slate-700" title={it.name}>
              {it.slot + 1}. {it.name}
            </span>
            <span className="order-last col-span-2 sm:order-none sm:col-span-1">
              <input
                type="range"
                min="0"
                max="100"
                value={alloc[it.slot]}
                onChange={(e) => onChange(it.slot, Number(e.target.value))}
                className="h-8 w-full accent-orange-600"
                aria-label={`Allocation to ${it.name}`}
              />
            </span>
            <span className="text-right tabular-nums font-medium text-slate-800">{alloc[it.slot]}%</span>
          </label>
        ))}
      </div>
      {!ok && total > 0 && (
        <p className="mt-2 text-xs text-amber-700">
          Allocation is not 100%. Results use your weights scaled to 100%. Press Auto-Balance to fix the sliders.
        </p>
      )}
    </div>
  )
}
