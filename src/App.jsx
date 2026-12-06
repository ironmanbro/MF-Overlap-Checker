import { asOfMismatch } from './utils/asOf.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Printer, Download, Link2, Trash2, Layers, ShieldAlert, Info } from 'lucide-react'
import { FlaskConical } from 'lucide-react'
import { SAMPLE_FUNDS } from './data/sampleFunds.js'
import {
  normalizeFund,
  overlapMatrix,
  effectiveNumberOfFunds,
  neffTakeaway,
  commonStocks,
  lookThrough,
  autoBalance,
  normalizeAllocation,
} from './utils/overlapEngine.js'
import { loadSchemesMaster, resolveHoldings } from './utils/resolveFund.js'
import { encodeState, decodeState } from './utils/shareState.js'
import { overlapVerdict } from './utils/verdict.js'
import { StockSearch, SectorOverlap, Concentration, MonthChange, Tip } from './components/Insights.jsx'
import { ThemeToggle, RupeeInput, SavedComparisons, Alternatives } from './components/Extras.jsx'
import CasImport from './components/CasImport.jsx'
import FundSlot from './components/FundSlot.jsx'
import AllocationPanel from './components/AllocationPanel.jsx'
import Heatmap from './components/Heatmap.jsx'
import NetworkMap from './components/NetworkMap.jsx'
import { HoldingsView, CommonStocksTable, LookThroughView } from './components/Tables.jsx'
import Methodology from './components/Methodology.jsx'

const SLOTS = 5

function Card({ title, subtitle, children }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {subtitle && <p className="mb-3 text-xs text-slate-600">{subtitle}</p>}
      <div className={subtitle ? '' : 'mt-3'}>{children}</div>
    </section>
  )
}

export default function App() {
  const [slots, setSlots] = useState(() => Array(SLOTS).fill(null))
  const [alloc, setAlloc] = useState(Array(SLOTS).fill(20))
  const [minFunds, setMinFunds] = useState(3)
  const [master, setMaster] = useState(null)
  const [masterError, setMasterError] = useState(false)

  const [hydrated, setHydrated] = useState(false)
  const [copied, setCopied] = useState(false)
  const restored = useRef(false)

  useEffect(() => {
    loadSchemesMaster().then(setMaster).catch(() => {
      setMasterError(true)
      setHydrated(true)
    })
  }, [])

  // Restore funds from a share link (?f=code.code&a=pct.pct) or from the last visit.
  useEffect(() => {
    if (!master || restored.current) return
    restored.current = true
    let saved = ''
    try {
      saved = localStorage.getItem('mfoc:last') || ''
    } catch {
      /* private mode */
    }
    const { codes, alloc: al } = decodeState(window.location.search || saved)
    if (!codes.length) return setHydrated(true)
    Promise.all(
      codes.map(async (c) => {
        const sch = master.schemes.find((x) => x.schemeCode === c)
        return sch ? (await resolveHoldings(sch)).fund : null
      }),
    )
      .then((funds) => {
        setSlots(Array.from({ length: SLOTS }, (_, i) => funds[i] || null))
        setAlloc(Array.from({ length: SLOTS }, (_, i) => al[i] ?? 20))
      })
      .finally(() => setHydrated(true))
  }, [master])

  const shareQuery = encodeState(slots, alloc)
  useEffect(() => {
    if (!hydrated) return
    window.history.replaceState(null, '', shareQuery ? `?${shareQuery}` : window.location.pathname)
    try {
      localStorage.setItem('mfoc:last', shareQuery)
    } catch {
      /* ignore */
    }
  }, [shareQuery, hydrated])

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this link', window.location.href)
    }
  }

  const model = useMemo(() => {
    const normalized = slots.map((f) => (f ? normalizeFund(f) : null))
    const activeIdx = normalized.map((f, i) => (f && f.holdings.length ? i : -1)).filter((i) => i >= 0)
    const funds = activeIdx.map((i) => normalized[i])
    const a = activeIdx.map((i) => alloc[i])
    const ready = funds.length >= 2
    const matrix = ready ? overlapMatrix(funds) : null
    const neff = ready ? effectiveNumberOfFunds(a, matrix) : null
    const common = funds.length ? commonStocks(funds, Math.min(minFunds, Math.max(2, funds.length))) : []
    const lt = funds.length ? lookThrough(funds, a) : { stocks: [], sectors: [], allStocks: [], allSectors: [] }
    return { activeIdx, funds, a, ready, matrix, neff, common, lt }
  }, [slots, alloc, minFunds])

  const updateSlot = (i, fund) => {
    setSlots((s) => s.map((x, k) => (k === i ? fund : x)))
  }
  const clearSlot = (i) => updateSlot(i, null)
  const loadSample = () => {
    setSlots(SAMPLE_FUNDS.map((f) => ({ ...f, isSample: true })))
    setAlloc(Array(SLOTS).fill(20))
  }
  const importCas = async (schemes, al) => {
    const funds = await Promise.all(schemes.map(async (sch) => (await resolveHoldings(sch)).fund))
    setSlots(Array.from({ length: SLOTS }, (_, i) => funds[i] || null))
    setAlloc(Array.from({ length: SLOTS }, (_, i) => al[i] ?? 20))
  }
  const clearAll = () => {
    setSlots(Array(SLOTS).fill(null))
  }
  const setAllocAt = (slot, v) => setAlloc((al) => al.map((x, k) => (k === slot ? v : x)))
  const doAutoBalance = () => {
    const bal = autoBalance(model.activeIdx.map((i) => alloc[i]))
    setAlloc((al) => {
      const next = [...al]
      model.activeIdx.forEach((slot, k) => (next[slot] = bal[k]))
      return next
    })
  }
  const doExport = async () => {
    const { exportWorkbook } = await import('./utils/excelExport.js')
    const a = normalizeAllocation(model.a)
    exportWorkbook({
      funds: model.funds,
      alloc: a || model.a.map(() => 0),
      matrix: model.matrix,
      common: model.common,
      minFunds: Math.min(minFunds, Math.max(2, model.funds.length)),
      lookThrough: model.lt,
      neff: model.neff,
    })
  }

  const lastFilled = slots.reduce((m, f, i) => (f ? i : m), -1)
  const visible = Math.min(SLOTS, Math.max(2, lastFilled + 2))
  const verdict = overlapVerdict(model.funds, model.matrix)
  const asOf = asOfMismatch(slots)
  const items = model.activeIdx.map((slot) => ({ slot, name: model.funds[model.activeIdx.indexOf(slot)].label }))

  return (
    <main id="main" className="mx-auto max-w-6xl space-y-5 px-4 py-6 text-slate-800">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <Layers className="text-orange-600" />
          <h1 className="text-2xl font-bold text-slate-900">Mutual Fund Overlap Checker</h1>
          <div className="ml-auto flex flex-wrap gap-2">
            <button onClick={loadSample} className="inline-flex items-center gap-1.5 rounded-lg border border-orange-300 bg-white min-h-11 px-3 py-2 text-sm font-medium text-orange-700 hover:bg-orange-50">
              <FlaskConical size={15} /> Try an example
            </button>
            {master && <CasImport master={master} onImport={importCas} />}
            <button onClick={() => window.print()} disabled={!model.ready} className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white min-h-11 px-3 py-2 text-sm hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40">
              <Printer size={15} /> Save as PDF
            </button>
            <ThemeToggle />
            <button onClick={clearAll} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white min-h-11 px-3 py-2 text-sm hover:bg-slate-100">
              <Trash2 size={15} /> Clear all
            </button>
            <button
              onClick={copyLink}
              disabled={!shareQuery}
              title={shareQuery ? 'Copy a link to this comparison' : 'Add a fund from search to get a link'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white min-h-11 px-3 py-2 text-sm hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Link2 size={15} /> {copied ? 'Link copied' : 'Copy link'}
            </button>
            <button
              onClick={doExport}
              disabled={!model.ready}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 min-h-11 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download size={15} /> Export Study Workbook (.xlsx)
            </button>
          </div>
        </div>
        <p className="text-sm text-slate-600">
          Pick 2 to 5 Indian mutual funds and see which stocks they share. Holdings are the AMCs' monthly disclosures. Files you upload are read in your browser and are never sent to a server.
          Educational only: no buy, sell, switch or hold views.
        </p>
        {slots.some((f) => f?.isSample) && (
          <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" role="note">
            <ShieldAlert size={18} className="mt-0.5 shrink-0" />
            <span>
              <strong>Sample data is illustrative.</strong> Funds named "Sample … (illustrative)" have made-up weights and dates to show how the tool works. They are not real AMC disclosures. Replace them with real funds using the search box.
            </span>
          </div>
        )}
      </header>

      {asOf && (
        <div className="mb-4 flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" role="alert">
          <ShieldAlert size={18} className="mt-0.5 shrink-0" />
          <span>
            <strong>These funds have different as-of dates.</strong>{' '}
            {asOf.dates.length > 1 && <>Holdings range from {asOf.dates[0]} to {asOf.dates[asOf.dates.length - 1]}. </>}
            {asOf.missing.length > 0 && <>No date for: {asOf.missing.join(', ')}. </>}
            Overlap compares snapshots from different months, so treat it as approximate.
          </span>
        </div>
      )}

      <Card title="1. Your funds" subtitle="Search by fund name and add 2 to 5. If a fund has no data, drop its AMC monthly portfolio file.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {slots.slice(0, visible).map((f, i) => (
            <FundSlot key={i} index={i} fund={f} master={master} masterError={masterError} onChange={(nf) => updateSlot(i, nf)} onClear={() => clearSlot(i)} />
          ))}
        </div>
      </Card>

      {model.funds.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-base font-medium text-slate-800">See what your funds really share</p>
          <ol className="mx-auto mt-2 max-w-sm space-y-1 text-left text-sm text-slate-600">
            <li>1. Search two funds above, or import your CAS.</li>
            <li>2. Read the overlap score and the common stocks.</li>
            <li>3. Move the sliders to match what you hold.</li>
          </ol>
          <button onClick={loadSample} className="mt-4 rounded-lg bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700">
            Try an example
          </button>
        </div>
      ) : (
        <>
          <Card title="2. Holdings" subtitle="Stocks in each fund. The last column shows how many of your funds also hold the stock.">
            <HoldingsView funds={model.funds} />
          </Card>

          {!model.ready ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-600">Add a second fund to compare overlap and common stocks.</p>
          ) : (
            <>
              <Card title="3. Common stocks" subtitle="Stocks several of your funds hold at once.">
                <CommonStocksTable funds={model.funds} rows={model.common} minFunds={minFunds} setMinFunds={setMinFunds} />
              </Card>

              <div>
                <AllocationPanel items={items} alloc={alloc} onChange={setAllocAt} onAutoBalance={doAutoBalance} />
                <RupeeInput items={items} onApply={(m) => setAlloc((al) => al.map((x, k) => (k in m ? m[k] : x)))} />
              </div>

              {verdict && (
                <div
                  className={`flex gap-2 rounded-xl border p-4 text-sm ${verdict.level === 'high' ? 'border-red-200 bg-red-50 text-red-900' : verdict.level === 'moderate' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}
                  aria-live="polite"
                >
                  <Info size={18} className="mt-0.5 shrink-0" />
                  <span>{verdict.text} <span className="opacity-70">Facts about holdings only, not advice.</span></span>
                </div>
              )}

              <div className="rounded-xl border border-orange-200 bg-orange-50 p-4" aria-live="polite">
                <div className="text-xs font-semibold uppercase tracking-wide text-orange-700">How many funds do you really own?<Tip text="Effective number of funds: 1 means everything is effectively one fund, higher means more independent holdings. Based on shared stocks and your allocation." /></div>
                <div className="mt-1 flex flex-wrap items-baseline gap-3">
                  <span className="text-4xl font-bold text-orange-700 tabular-nums">{model.neff == null ? '–' : model.neff.toFixed(2)}</span>
                  <span className="text-slate-800">{neffTakeaway(model.neff, model.funds.length)}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600">A rough guide to diversification by shared holdings. It describes overlap only and is not advice.</p>
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                <Card title="Overlap heatmap" subtitle="Share of each fund's portfolio that is the same stocks at the same or lower weight.">
                  <Heatmap funds={model.funds} matrix={model.matrix} />
                </Card>
                <Card title="Overlap network" subtitle="Funds as nodes, line thickness = pairwise overlap.">
                  <NetworkMap funds={model.funds} matrix={model.matrix} />
                </Card>
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                <Card title="Sector overlap" subtitle="How much each pair shares by sector, not by stock.">
                  <SectorOverlap funds={model.funds} />
                </Card>
                <Card title="Concentration" subtitle="How top-heavy your combined portfolio is.">
                  <Concentration lt={model.lt} />
                </Card>
              </div>

              <Card title="Look-through portfolio" subtitle="What you own underneath, given your allocation. Updates as you move the sliders.">
                <LookThroughView lt={model.lt} />
              </Card>
            </>
          )}
        </>
      )}

      {model.funds.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Who holds this stock?" subtitle="Type a company to see which of your funds hold it and at what weight.">
            <StockSearch funds={model.funds} />
          </Card>
          <Card title="Month on month" subtitle="What changed since the last monthly disclosure.">
            <MonthChange funds={model.funds} codes={model.funds.map((f) => f.schemeCode)} />
          </Card>
        </div>
      )}
      {model.funds.length > 0 && (
        <Card title="Lower-overlap funds in the same category" subtitle="Ranks funds from the same SEBI category by how much they overlap with one of yours. Funds with no data here are left out.">
          <Alternatives funds={model.funds} master={master} />
        </Card>
      )}
      <SavedComparisons query={shareQuery} onLoad={(q) => { window.location.search = `?${q}` }} />

      <Methodology />
      <footer className="pb-6 text-center text-xs text-slate-600">
        Educational tool. Not investment advice. Verify figures against the AMC's own disclosure.
      </footer>
    </main>
  )
}
