import { Tip } from './Insights.jsx'
import { riskColor } from '../utils/kpis.js'

function Metric({ label, tip, children, foot }) {
  return (
    <div className="flex flex-col rounded-lg border border-slate-200 bg-white p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
        {tip && <Tip text={tip} />}
      </div>
      <div className="mt-2 flex-1">{children}</div>
      <div className="mt-2 text-xs leading-snug text-slate-600">{foot}</div>
    </div>
  )
}

export default function KpiRibbon({ k }) {
  const pctW = k.score == null ? 0 : Math.max(0, Math.min(100, k.score))
  const peakT = k.peak ? Math.min(1, k.peak.weight / 10) : 0
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-live="polite" aria-label="Key portfolio metrics">
      <Metric
        label="Effective Funds (N_eff)"
        tip="Effective number of funds: 1 / Σ(aᵢ·aⱼ·Oᵢⱼ). 1 means everything is effectively one fund; equal to your fund count means no overlap. Overlap only, not advice."
        foot={k.neff == null ? 'Set an allocation above 0%.' : <span style={{ color: k.band.color }} className="font-medium">{k.band.verdict}</span>}
      >
        <div className="font-mono text-3xl font-bold leading-none text-slate-900">
          {k.neff == null ? '–' : k.neff.toFixed(1)}
          <span className="text-lg font-medium text-slate-400"> / {k.n.toFixed(1)}</span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.round(pctW)} aria-valuemin={0} aria-valuemax={100} aria-label="Effective funds as share of fund count">
          <div className="h-full rounded-full" style={{ width: `${pctW}%`, background: k.band.color }} />
        </div>
      </Metric>

      <Metric
        label="Diversification Score"
        tip="N_eff ÷ number of funds. 100% means every fund adds independent exposure; lower means more duplication."
        foot={k.score == null ? '–' : `${k.neff.toFixed(2)} independent funds out of ${k.n} held.`}
      >
        <div className="font-mono text-3xl font-bold leading-none" style={{ color: k.band.color }}>
          {k.score == null ? '–' : `${k.score.toFixed(0)}%`}
        </div>
        <div className="mt-3 text-xs font-medium text-slate-700">independent exposure</div>
      </Metric>

      <Metric
        label="Peak Single-Stock Risk"
        tip="Largest look-through stock weight across your whole portfolio, given your allocation."
        foot={k.peak ? `${k.peak.isin} · look-through weight` : 'No holdings loaded.'}
      >
        <div className="font-mono text-3xl font-bold leading-none" style={{ color: k.peak ? riskColor(peakT) : '#64748B' }}>
          {k.peak ? `${k.peak.weight.toFixed(2)}%` : '–'}
        </div>
        <div className="mt-3 truncate text-sm font-semibold text-slate-900" title={k.peak?.name}>{k.peak ? k.peak.name : '–'}</div>
      </Metric>

      <Metric
        label="Look-Through Breadth"
        tip="Unique ISINs you hold underneath all funds, and how many of those are held by 3 or more of your funds."
        foot={k.n < 3 ? 'Needs 3+ funds to count shared names.' : `${k.multi} of ${k.unique} names are held by 3+ funds.`}
      >
        <div className="font-mono text-3xl font-bold leading-none text-slate-900">
          {k.unique}
          <span className="text-lg font-medium text-slate-400"> ISINs</span>
        </div>
        <div className="mt-3 text-sm font-semibold text-slate-900">
          <span className="font-mono">{k.n < 3 ? '–' : k.multi}</span> held by 3+ funds
        </div>
      </Metric>
    </div>
  )
}
