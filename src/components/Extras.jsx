import { useEffect, useState } from 'react'
import { Bookmark, Moon, Sun, Trash2 } from 'lucide-react'
import { normalizeFund, pairCommonStocks } from '../utils/overlapEngine.js'
import { allocFromValues } from '../utils/cas.js'

export function ThemeToggle() {
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('mfoc:theme') === 'dark'
    } catch {
      return false
    }
  })
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try {
      localStorage.setItem('mfoc:theme', dark ? 'dark' : 'light')
    } catch {
      /* ignore */
    }
  }, [dark])
  return (
    <button onClick={() => setDark((d) => !d)} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-100">
      {dark ? <Sun size={15} /> : <Moon size={15} />} {dark ? 'Light' : 'Dark'}
    </button>
  )
}

// Rupee amounts -> whole-number percentages that sum to 100.
export function RupeeInput({ items, onApply }) {
  const [v, setV] = useState({})
  const vals = items.map((it) => ({ slot: it.slot, value: Number(v[it.slot]) || 0 }))
  const total = vals.reduce((s, x) => s + x.value, 0)
  const apply = () => {
    const al = allocFromValues(vals.filter((x) => x.value > 0), 5)
    const out = {}
    vals.filter((x) => x.value > 0).forEach((x, k) => (out[x.slot] = al[k]))
    onApply(out)
  }
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-slate-600">Enter rupee amounts instead</summary>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {items.map((it) => (
          <label key={it.slot} className="flex items-center gap-2">
            <span className="w-1/2 truncate text-slate-700" title={it.name}>{it.name}</span>
            <input type="number" min="0" inputMode="numeric" placeholder="₹ invested" value={v[it.slot] ?? ''} onChange={(e) => setV({ ...v, [it.slot]: e.target.value })} className="w-1/2 rounded border border-slate-300 px-2 py-1" />
          </label>
        ))}
      </div>
      <button onClick={apply} disabled={total <= 0} className="mt-2 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40">Convert to percentages</button>
    </details>
  )
}

const KEY = 'mfoc:saved'
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}

export function SavedComparisons({ query, onLoad }) {
  const [list, setList] = useState(read)
  const [name, setName] = useState('')
  const persist = (l) => {
    setList(l)
    try {
      localStorage.setItem(KEY, JSON.stringify(l))
    } catch {
      /* ignore */
    }
  }
  return (
    <div className="no-print rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="mb-2 flex items-center gap-1.5 font-semibold text-slate-800"><Bookmark size={15} /> Saved comparisons <span className="text-xs font-normal text-slate-500">(kept in this browser only)</span></h3>
      <div className="flex flex-wrap gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name this comparison" aria-label="Name for this comparison" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
        <button disabled={!query || !name.trim()} onClick={() => { persist([...list.filter((x) => x.name !== name.trim()), { name: name.trim(), q: query }].slice(-20)); setName('') }} className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm text-white disabled:opacity-40">Save</button>
      </div>
      {list.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-100 text-sm">
          {list.map((s) => (
            <li key={s.name} className="flex items-center gap-2 py-1.5">
              <button onClick={() => onLoad(s.q)} className="flex-1 truncate text-left text-orange-700 hover:underline">{s.name}</button>
              <button aria-label={`Delete ${s.name}`} onClick={() => persist(list.filter((x) => x.name !== s.name))} className="-m-2 p-2 text-slate-500 hover:text-red-600"><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const getStatic = (code) =>
  fetch(`/data/funds/${code}.json`)
    .then((r) => (r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : null))
    .then((j) => (j && j.holdings && j.holdings.length ? j : null))
    .catch(() => null)

// Same-category funds ranked by overlap with the chosen fund (lowest first). Facts only.
export function Alternatives({ funds, master }) {
  const eligible = funds.map((f, i) => ({ f, i })).filter(({ f }) => f.schemeCode)
  const [pick, setPick] = useState(0)
  const [state, setState] = useState({ busy: false, rows: null, cat: '' })
  if (!master || !eligible.length) return <p className="text-sm text-slate-500">Load a fund from search to use this.</p>
  const run = async () => {
    const base = eligible[Math.min(pick, eligible.length - 1)].f
    const me = master.schemes.find((s) => s.schemeCode === base.schemeCode)
    if (!me) return
    setState({ busy: true, rows: null, cat: me.category })
    const held = new Set(funds.map((f) => f.schemeCode))
    const cands = master.schemes.filter((s) => s.category === me.category && s.plan === me.plan && !held.has(s.schemeCode)).slice(0, 60)
    const nb = normalizeFund(base)
    const got = (await Promise.all(cands.map(async (s) => ({ s, j: await getStatic(s.schemeCode) })))).filter((x) => x.j)
    const rows = got
      .map(({ s, j }) => ({ name: s.name, v: pairCommonStocks(nb, normalizeFund(j)).reduce((t, x) => t + x.minWeight, 0) }))
      .sort((a, b) => a.v - b.v)
    setState({ busy: false, rows, cat: me.category })
  }
  return (
    <div className="text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <select value={pick} onChange={(e) => setPick(Number(e.target.value))} className="rounded-lg border border-slate-300 px-2 py-1.5" aria-label="Fund to compare against">
          {eligible.map(({ f }, k) => <option key={k} value={k}>{f.label}</option>)}
        </select>
        <button onClick={run} disabled={state.busy} className="rounded-lg bg-slate-900 px-3 py-1.5 text-white disabled:opacity-40">{state.busy ? 'Comparing…' : 'Compare with same-category funds'}</button>
      </div>
      {state.rows && (
        <div className="mt-2">
          <p className="mb-1 text-xs text-slate-500">{state.cat}: {state.rows.length} funds with data, lowest overlap first. This is a fact about holdings, not a recommendation.</p>
          <ol className="space-y-1">
            {state.rows.slice(0, 5).map((r) => <li key={r.name} className="flex justify-between gap-2"><span className="truncate">{r.name}</span><span className="tabular-nums">{r.v.toFixed(1)}%</span></li>)}
          </ol>
        </div>
      )}
    </div>
  )
}
