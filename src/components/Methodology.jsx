import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

export default function Methodology() {
  const [open, setOpen] = useState(false)
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold text-slate-800"
        aria-expanded={open}
      >
        Methodology &amp; Interview Notes
        <ChevronDown size={18} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-slate-100 px-4 py-4 text-sm leading-relaxed text-slate-700">
          <div>
            <h4 className="font-semibold">Steps</h4>
            <ol className="ml-5 list-decimal">
              <li>Keep equity rows with a valid ISIN. Rescale each fund so equity weights add to 100%.</li>
              <li>Overlap(A,B) = sum, over ISINs both funds hold, of the smaller of the two weights. 0% = nothing shared, 100% = identical.</li>
              <li>N_eff = 1 / Σ(aᵢ·aⱼ·Oᵢⱼ), with a = your allocation and O = overlap matrix (diagonal 1). With equal money in n funds and average overlap o, N_eff = n / (1 + (n−1)·o). It is a rough guide, not an official metric.</li>
              <li>Look-through weight of a stock = Σ(allocation to fund × stock weight in that fund).</li>
            </ol>
          </div>
          <div>
            <h4 className="font-semibold">Why match by ISIN?</h4>
            <p>
              Names are written differently across AMC files ("HDFC Bank Ltd." vs "HDFC Bank Limited"). An ISIN is a unique code for one security, so matching on it avoids false
              mismatches and false matches.
            </p>
          </div>
          <div>
            <h4 className="font-semibold">Overlap is not return correlation</h4>
            <p>
              Two funds with low stock overlap can still move together if they hold similar sectors or styles. Overlap of holdings says what is owned, not how returns
              co-move.
            </p>
          </div>
          <div>
            <h4 className="font-semibold">Limits</h4>
            <ul className="ml-5 list-disc">
              <li>Holdings are a monthly snapshot and each fund may have a different "as of" date.</li>
              <li>Only equity-share ISINs are counted. Debt, cash, derivatives and units of other funds are ignored, then equity is rescaled to 100%.</li>
              <li>Sector labels differ between AMCs. The most common label across funds is used.</li>
              <li>Average weight in the common-stocks table is over the funds that hold the stock.</li>
              <li>The built-in sample funds are illustrative, not real AMC disclosures.</li>
            </ul>
          </div>
          <p className="rounded-lg bg-amber-50 p-3 text-amber-900">
            <strong>Disclaimer:</strong> This tool is for education and portfolio analytics only. It describes overlap. It does not recommend buying, selling, switching or
            holding any fund or security, and is not investment advice. Check any number against the AMC's own disclosure before using it.
          </p>
        </div>
      )}
    </section>
  )
}
