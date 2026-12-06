// Institutional disclosure footer: methodology, data provenance and the educational-only notice.
const H = 'text-[11px] font-semibold uppercase tracking-wider text-slate-500'
const P = 'mt-1.5 text-xs leading-relaxed text-slate-600'

export default function Disclosure({ funds }) {
  const dates = [...new Set(funds.map((f) => (f.asOfDate || '').slice(0, 10)).filter(Boolean))].sort()
  return (
    <footer className="rounded-xl border border-slate-200 bg-white" aria-label="Disclosures and methodology">
      <div className="border-b border-slate-100 px-5 py-3 text-sm font-semibold text-slate-900">Disclosures &amp; Methodology</div>
      <div className="grid gap-x-8 gap-y-5 px-5 py-4 md:grid-cols-3">
        <section>
          <h3 className={H}>Calculation</h3>
          <ul className={`${P} list-disc pl-4`}>
            <li>Equity rows with a valid ISIN are kept and rescaled to 100% per fund.</li>
            <li>Overlap(A,B) = Σ min(wA, wB) over shared ISINs.</li>
            <li>N_eff = 1 / Σ(aᵢ·aⱼ·Oᵢⱼ), a = your allocation. A rough guide, not an official metric.</li>
            <li>Look-through weight = Σ(allocation × stock weight in fund).</li>
          </ul>
        </section>
        <section>
          <h3 className={H}>ISIN matching</h3>
          <p className={P}>
            Securities are matched on ISIN, never on name. AMC files write names differently (&ldquo;HDFC Bank Ltd.&rdquo; vs &ldquo;HDFC Bank Limited&rdquo;); an ISIN identifies one security, avoiding false matches and misses.
          </p>
          <h3 className={`${H} mt-4`}>Overlap is not return correlation</h3>
          <p className={P}>Funds with little stock overlap can still move together through similar sectors or styles. Overlap describes what is owned, not how returns co-move.</p>
        </section>
        <section>
          <h3 className={H}>Data &amp; limits</h3>
          <ul className={`${P} list-disc pl-4`}>
            <li>Source: AMC monthly portfolio disclosures (AMFI scheme list). {dates.length ? <>Loaded as-of: <span className="font-mono">{dates.join(', ')}</span>.</> : null}</li>
            <li>Funds may carry different as-of dates. Debt, cash, derivatives and fund units are excluded.</li>
            <li>Sector labels vary by AMC. Verify any figure against the AMC&rsquo;s own file.</li>
          </ul>
        </section>
      </div>
      <p className="rounded-b-xl border-t border-slate-100 bg-slate-50 px-5 py-3 text-xs leading-relaxed text-slate-600">
        <strong className="text-slate-800">Educational use only.</strong> This tool is for education and portfolio analytics and is not investment advice, research or a recommendation from a SEBI-registered investment adviser or research analyst. It does not suggest buying, selling, switching or holding any fund or security. Past holdings do not predict future results.
      </p>
    </footer>
  )
}
