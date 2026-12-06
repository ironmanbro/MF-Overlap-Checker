import { useEffect, useMemo, useRef, useState } from 'react'
import { Upload, X, AlertTriangle, Search, Loader2, ExternalLink, ChevronDown } from 'lucide-react'
import { searchSchemes, resolveHoldings } from '../utils/resolveFund.js'
import { fetchNav } from '../utils/nav.js'

const TYPES = [
  ['', 'All types'],
  ['large cap', 'Large cap'],
  ['mid cap', 'Mid cap'],
  ['small cap', 'Small cap'],
  ['flexi', 'Flexi cap'],
  ['multi cap', 'Multi cap'],
  ['elss', 'ELSS tax saver'],
  ['index', 'Index funds'],
  ['hybrid', 'Hybrid'],
  ['sectoral|thematic', 'Sectoral / thematic'],
]

const AMFI_URL = 'https://www.amfiindia.com/online-center/portfolio-disclosure'
const TIER_TEXT = {
  1: 'Loaded from the repository data files.',
  2: 'Loaded from the live holdings API. Verify against the AMC file.',
}

// One of the 5 fund slots: search box (all AMFI schemes), 3-tier resolution, upload fallback.
export default function FundSlot({ index, fund, master, masterError, onChange, onClear }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null) // {type:'ok'|'err'|'info', text}
  const [drag, setDrag] = useState(false)
  const [edit, setEdit] = useState(false)
  const [type, setType] = useState('')
  const [nav, setNav] = useState(null)
  const input = useRef(null)
  const box = useRef(null)

  const pool = useMemo(() => {
    if (!master || !type) return master?.schemes || []
    const rx = new RegExp(type, 'i')
    return master.schemes.filter((s) => rx.test(s.category))
  }, [master, type])
  const results = useMemo(() => (master ? searchSchemes(pool, query) : []), [master, pool, query])

  useEffect(() => setActive(0), [query])
  const code = fund?.schemeCode
  useEffect(() => {
    let live = true
    setNav(null)
    if (code) fetchNav(code).then((n) => live && setNav(n))
    return () => {
      live = false
    }
  }, [code])
  useEffect(() => {
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  async function choose(scheme) {
    setOpen(false)
    setQuery('')
    setBusy(true)
    setMsg(null)
    try {
      const { tier, fund: f } = await resolveHoldings(scheme)
      onChange(f)
      if (tier === 3) setMsg({ type: 'info', text: 'tier3' })
      else setMsg({ type: 'ok', text: `${TIER_TEXT[tier]} ${f.holdings.length} equity holdings.` })
    } catch (e) {
      setMsg({ type: 'err', text: `Could not load this fund: ${e.message}` })
    } finally {
      setBusy(false)
    }
  }

  async function handleFile(file) {
    if (!file) return
    try {
      const buf = await file.arrayBuffer()
      const { parseHoldingsFile } = await import('../utils/parseUpload.js')
      const res = parseHoldingsFile(buf)
      const { isSample, ...rest } = fund || {}
      onChange({
        ...rest,
        fundName: fund?.fundName || file.name.replace(/\.[^.]+$/, ''),
        amcName: fund?.amcName || '',
        asOfDate: fund?.asOfDate || '',
        sourceUrl: fund?.sourceUrl || '',
        holdings: res.holdings,
      })
      setMsg({
        type: 'ok',
        text: `Loaded ${res.holdings.length} equity rows from "${res.sheet}"${res.skipped ? `; skipped ${res.skipped} non-equity/invalid rows` : ''}${res.scaledFromFraction ? '; weights were fractions, converted to %' : ''}.`,
      })
    } catch (e) {
      setMsg({ type: 'err', text: e.message })
    }
  }

  function onKey(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((a) => Math.min(a + 1, Math.max(results.length - 1, 0)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && open && results[active]) {
      e.preventDefault()
      choose(results[active])
    } else if (e.key === 'Escape') setOpen(false)
  }

  const set = (k) => (e) => onChange({ ...(fund || { holdings: [] }), [k]: e.target.value })
  const field = 'w-full rounded border border-slate-300 px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400'
  const needsFile = fund && fund.holdings.length === 0

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-700">Fund {index + 1}</span>
        {fund && (
          <button
            onClick={() => {
              setMsg(null)
              onClear()
            }}
            className="-m-2 p-2 text-slate-600 hover:text-red-600"
            aria-label={`Clear fund ${index + 1}`}
          >
            <X size={16} />
          </button>
        )}
      </div>

      <div ref={box} className="relative mb-2">
        <div className="flex items-center gap-2 rounded border border-slate-300 px-2 focus-within:ring-2 focus-within:ring-amber-400">
          {busy ? <Loader2 size={14} className="animate-spin text-slate-600" /> : <Search size={14} className="text-slate-600" />}
          <input
            role="combobox"
            aria-expanded={open && results.length > 0}
            aria-controls={`scheme-list-${index}`}
            aria-autocomplete="list"
            aria-label={`Search fund for slot ${index + 1}`}
            className="w-full py-2 text-sm outline-none"
            placeholder={masterError ? 'Search unavailable' : master ? (fund ? 'Change fund…' : 'Add a fund, e.g. "parag parikh flexi"') : 'Loading schemes…'}
            value={query}
            disabled={!master}
            onChange={(e) => {
              setQuery(e.target.value)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKey}
          />
        </div>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          aria-label={`Fund type filter for slot ${index + 1}`}
          className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600"
        >
          {TYPES.map(([v, l]) => (
            <option key={l} value={v}>{l}</option>
          ))}
        </select>
        {open && query.trim() && (
          <ul
            id={`scheme-list-${index}`}
            role="listbox"
            className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg"
          >
            {results.length === 0 ? (
              <li className="px-3 py-2 text-xs text-slate-600">No scheme matches. Try fewer words, e.g. "hdfc flexi".</li>
            ) : (
              results.map((s, i) => (
                <li
                  key={s.schemeCode}
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    choose(s)
                  }}
                  className={`cursor-pointer px-3 py-2 text-xs ${i === active ? 'bg-amber-50' : ''}`}
                >
                  <div className="font-medium text-slate-800">{s.name}</div>
                  <div className="text-slate-600">
                    {s.amc.replace(/ Mutual Fund$/i, '')} · {s.plan} · {s.category}
                  </div>
                </li>
              ))
            )}
          </ul>
        )}
        {masterError && <p className="mt-1 text-xs text-red-600">Could not load the scheme list. You can still upload a file.</p>}
      </div>

      {fund && fund.holdings.length > 0 && (
        <div className="mb-2">
          <div className="text-sm font-semibold text-slate-800" title={fund.fundName}>{fund.fundName || 'Unnamed fund'}</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
            {fund.amcName && <span>{fund.amcName.replace(/ Mutual Fund$/i, '')}</span>}
            <span aria-hidden="true">·</span>
            <span className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-medium ${fund.asOfDate ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-300 bg-amber-100 text-amber-900'}`}>
              {fund.asOfDate ? `As of ${fund.asOfDate}` : 'As of: date missing'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{fund.sourceLabel || (fund.sourceUrl ? 'AMC file' : 'source not set')}</span>
          </div>
          {nav && (
            <div className="mt-1 text-xs text-slate-600" title="Past returns from the public NAV API. Not a forecast.">
              NAV ₹{nav.nav.toFixed(2)} ({nav.navDate})
              {[['1Y', nav.r1], ['3Y', nav.r3], ['5Y', nav.r5]].filter(([, v]) => v != null).map(([k, v]) => (
                <span key={k} className="ml-2 whitespace-nowrap">{k} {v >= 0 ? '+' : ''}{v.toFixed(1)}%</span>
              ))}
              <span className="ml-1 opacity-70">· past, p.a.</span>
            </div>
          )}
        </div>
      )}

      {fund && (fund.holdings.length === 0 || !fund.schemeCode || edit) ? (
        <div className="mb-2 grid gap-2">
          <input className={field} placeholder="Fund name" value={fund.fundName || ''} onChange={set('fundName')} aria-label="Fund name" />
          <input className={field} placeholder="AMC name" value={fund.amcName || ''} onChange={set('amcName')} aria-label="AMC name" />
          <input className={field} type="date" value={fund.asOfDate || ''} onChange={set('asOfDate')} aria-label="As of date" />
          <input className={field} placeholder="Source URL" value={fund.sourceUrl || ''} onChange={set('sourceUrl')} aria-label="Source URL" />
        </div>
      ) : (
        fund && fund.schemeCode && (
          <button onClick={() => setEdit(true)} className="mb-2 mr-4 inline-flex min-h-8 items-center gap-1 py-2 text-xs text-slate-600 hover:text-slate-800">
            <ChevronDown size={12} /> Edit details
          </button>
        )
      )}
      {fund && fund.schemeCode && !fund.isSample && (
        <a
          className="mb-2 inline-block min-h-8 py-2 text-xs text-slate-600 underline hover:text-slate-800"
          target="_blank"
          rel="noreferrer"
          href={`https://github.com/ironmanbro/MF-Overlap-Checker/issues/new?${new URLSearchParams({
            title: `Wrong data: ${fund.fundName} (${fund.schemeCode})`,
            body: `Scheme code: ${fund.schemeCode}
As of: ${fund.asOfDate || 'n/a'}
Source: ${fund.sourceLabel || fund.sourceUrl || 'n/a'}

What looks wrong:
`,
          })}`}
        >
          Report wrong data
        </a>
      )}

      {needsFile && (
        <div className="mb-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900" role="note">
          No holdings data for this scheme yet (for example a new fund). Download the monthly portfolio file from the{' '}
          <a href={AMFI_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium underline">
            AMFI Portfolio Disclosure page <ExternalLink size={11} />
          </a>{' '}
          (it links to each AMC), then drop it below.
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          handleFile(e.dataTransfer.files[0])
        }}
        onClick={() => input.current?.click()}
        className={`flex cursor-pointer items-center gap-2 rounded-lg border-2 border-dashed px-3 py-2 text-xs ${drag ? 'border-amber-500 bg-amber-50' : 'border-slate-300 text-slate-600 hover:border-amber-400'}`}
      >
        <Upload size={14} />
        <span>{fund && fund.holdings.length ? 'Replace with your own AMC file (.xlsx/.csv)' : 'Not found? Drop the AMC file (.xlsx/.csv) here'}</span>
        <input ref={input} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => handleFile(e.target.files[0])} />
      </div>

      {msg && msg.text !== 'tier3' && (
        <p className={`mt-1.5 flex gap-1 text-xs ${msg.type === 'err' ? 'text-red-600' : 'text-emerald-700'}`}>
          {msg.type === 'err' && <AlertTriangle size={13} className="mt-0.5 shrink-0" />}
          {msg.text}
        </p>
      )}
    </div>
  )
}
