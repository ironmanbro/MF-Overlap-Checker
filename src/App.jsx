import { asOfMismatch } from './utils/asOf.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Printer, Download, Link2, Trash2, Layers, ShieldAlert, Info } from 'lucide-react'
import { FlaskConical } from 'lucide-react'
import { SAMPLE_FUNDS } from './data/sampleFunds.js'
import {
  normalizeFund,
  overlapMatrix,
  effectiveNumberOfFunds,
  commonStocks,
  lookThrough,
  autoBalance,
  normalizeAllocation,
} from './utils/overlapEngine.js'
import { loadSchemesMaster, resolveHoldings } from './utils/resolveFund.js'
import { encodeState, decodeState } from './utils/shareState.js'
import { overlapVerdict } from './utils/verdict.js'
import { StockSearch, SectorOverlap, Concentration, MonthChange } from './components/Insights.jsx'
import { ThemeToggle, RupeeInput, SavedComparisons, Alternatives } from './components/Extras.jsx'
import CasImport from './components/CasImport.jsx'
import FundSlot from './components/FundSlot.jsx'
import AllocationPanel from './components/AllocationPanel.jsx'
import Heatmap from './components/Heatmap.jsx'
import NetworkMap from './components/NetworkMap.jsx'
import { HoldingsView, CommonStocksTable, LookThroughView } from './components/Tables.jsx'
import Disclosure from './components/Disclosure.jsx'
import KpiRibbon from './components/KpiRibbon.jsx'
import PresetBar from './components/PresetBar.jsx'
import PairDrawer from './components/PairDrawer.jsx'
import { computeKpis } from './utils/kpis.js'

const SLOTS = 5

function Card({ title, subtitle, children }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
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
  const [toast, setToast] = useState('')
  const [preset, setPreset] = useState(null)
  const [presetLoading, setPresetLoading] = useState(null)
  const [pair, setPair] = useState(null) // {i, j} indexes into model.funds
  const toastTimer = useRef(null)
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

  const showToast = (text) => {
    setToast(text)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2200)
  }
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      showToast('Copied!')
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
    const common3 = funds.length >= 3 ? commonStocks(funds, 3).length : 0
    const common = funds.length ? commonStocks(funds, Math.min(minFunds, Math.max(2, funds.length))) : []
    const lt = funds.length ? lookThrough(funds, a) : { stocks: [], sectors: [], allStocks: [], allSectors: [] }
    return { activeIdx, funds, a, ready, matrix, neff, common, common3, lt }
  }, [slots, alloc, minFunds])

  const updateSlot = (i, fund) => {
    setPreset(null)
    setSlots((s) => s.map((x, k) => (k === i ? fund : x)))
  }
  const clearSlot = (i) => updateSlot(i, null)
  const loadPreset = async (p) => {
    if (!master) return
    setPresetLoading(p.id)
    try {
      const funds = await Promise.all(
        p.funds.map(async (c) => {
          const sch = master.schemes.find((x) => x.schemeCode === c)
          if (!sch) throw new Error(`scheme ${c} not in master list`)
          return (await resolveHoldings(sch)).fund
        }),
      )
      setSlots(Array.from({ length: SLOTS }, (_, i) => funds[i] || null))
      setAlloc(Array(SLOTS).fill(20))
      setPreset(p.id)
    } catch (e) {
      showToast(`Could not load case study: ${e.message}`)
    } finally {
      setPresetLoading(null)
    }
  }
  const loadSample = () => {
    setPreset(null)
    setSlots(SAMPLE_FUNDS.map((f) => ({ ...f, isSample: true })))
    setAlloc(Array(SLOTS).fill(20))
  }
  const importCas = async (schemes, al) => {
    const funds = await Promise.all(schemes.map(async (sch) => (await resolveHoldings(sch)).fund))
    setSlots(Array.from({ length: SLOTS }, (_, i) => funds[i] || null))
    setAlloc(Array.from({ length: SLOTS }, (_, i) => al[i] ?? 20))
  }
  const clearAll = () => {
    setPreset(null)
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
  const kpis = computeKpis({ funds: model.funds, neff: model.neff, lt: model.lt, common3: model.common3 })
  const items = model.activeIdx.map((slot) => ({ slot, name: model.funds[model.activeIdx.indexOf(slot)].label }))

  return (
    <main id="main" className="mx-auto max-w-7xl space-y-5 px-4 py-6 text-slate-800">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <Layers className="text-emerald-600" />
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Portfolio analytics terminal</div>
            <h1 className="text-2xl font-semibold text-slate-900">Mutual Fund Overlap Checker</h1>
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <button onClick={loadSample} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white min-h-11 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100">
              <FlaskConical size={15} /> Try an example
            </button>
            {master && <CasImport master={master} onImport={importCas} />}
            <button onClick={() => window.print()} disabled={!model.ready} className="no-print inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white min-h-11 px-3 py-2 text-sm hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40">
              <Printer size={15} /> Save as PDF
            </button>
            <ThemeToggle />
            <button onClick={clearAll} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white min-h-11 px-3 py-2 text-sm hover:bg-slate-100">
              <Trash2 size={15} /> Clear all
            </button>
            <button
              onClick={copyLink}
              disabled={!shareQuery}
              title={shareQuery ? 'Copy a link to this comparison' : 'Add a fund from search to get a link'}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white min-h-11 px-3 py-2 text-sm hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Link2 size={15} /> Copy Analysis Link
            </button>
            <button
              onClick={doExport}
              disabled={!model.ready}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 min-h-11 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download size={15} /> Export Study Workbook (.xlsx)
            </button>
          </div>
        </div>
        <p className="max-w-[70ch] text-sm leading-relaxed text-slate-600">
          Pick 2 to 5 Indian mutual funds and see which stocks they share. Holdings come from each AMC's monthly disclosure. Files you upload stay in your browser. Educational only: no buy, sell or hold views.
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
        <div className="mb-4"><PresetBar active={preset} loading={presetLoading} disabled={!master} onPick={loadPreset} /></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {slots.slice(0, visible).map((f, i) => (
            <FundSlot key={i} index={i} fund={f} master={master} masterError={masterError} onChange={(nf) => updateSlot(i, nf)} onClear={() => clearSlot(i)} />
          ))}
        </div>
      </Card>

      {model.ready && <KpiRibbon k={kpis} />}

      {model.funds.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-base font-medium text-slate-800">See what your funds really share</p>
          <ol className="mx-auto mt-2 max-w-sm space-y-1 text-left text-sm text-slate-600">
            <li>1. Search two funds above, or import your CAS.</li>
            <li>2. Read the overlap score and the common stocks.</li>
            <li>3. Move the sliders to match what you hold.</li>
          </ol>
          <button onClick={loadSample} className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">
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

              <div className="grid gap-5 lg:grid-cols-2">
                <Card title="Overlap heatmap" subtitle="Share of each fund's portfolio that is the same stocks at the same or lower weight.">
                  <Heatmap funds={model.funds} matrix={model.matrix} onSelect={(i, j) => setPair({ i, j })} />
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

      <Disclosure funds={model.funds} />
      <PairDrawer a={pair && model.funds[pair.i]} b={pair && model.funds[pair.j]} onClose={() => setPair(null)} />
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center">
        {toast && <div className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-lg">{toast}</div>}
      </div>
    </main>
  )
}
