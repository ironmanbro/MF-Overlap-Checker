import { useRef, useState } from 'react'
import { FileUp } from 'lucide-react'
import { parseCasText, allocFromValues, pdfToText } from '../utils/cas.js'

export default function CasImport({ master, onImport }) {
  const [open, setOpen] = useState(false)
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const ref = useRef(null)

  const run = async (file) => {
    if (!file) return
    setBusy(true)
    setMsg('')
    try {
      const items = parseCasText(await pdfToText(file, pw))
      if (!items.length) throw new Error('No mutual fund holdings found. Use a "Detailed" or "Summary" CAS from CAMS or KFintech.')
      const byIsin = new Map(master.schemes.filter((s) => s.isin).map((s) => [s.isin, s]))
      const hit = items.filter((x) => byIsin.has(x.isin))
      if (!hit.length) throw new Error('Found your funds but could not match them to our list.')
      const al = allocFromValues(hit)
      onImport(hit.slice(0, 5).map((x) => byIsin.get(x.isin)), al)
      const skipped = items.length - hit.length
      setMsg(`Loaded ${Math.min(5, hit.length)} of your largest funds.${skipped ? ` ${skipped} not matched.` : ''}`)
      setPw('')
    } catch (e) {
      setMsg(/password/i.test(e?.message || e?.name || '') ? 'Wrong or missing PDF password.' : e.message || 'Could not read this PDF.')
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }

  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white min-h-11 px-3 py-2 text-sm hover:bg-slate-100">
        <FileUp size={15} /> Import my CAS
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-72 space-y-2 rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-lg">
          <p className="text-slate-600">Pick your CAMS/KFintech CAS PDF. It is read in your browser. Nothing is uploaded or saved. The password is only used to open the file.</p>
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="PDF password" autoComplete="off" className="w-full rounded border border-slate-300 px-2 py-1.5" />
          <input ref={ref} type="file" accept="application/pdf" disabled={busy} onChange={(e) => run(e.target.files?.[0])} className="w-full" />
          {busy && <p className="text-slate-600">Reading…</p>}
          {msg && <p className="text-slate-700">{msg}</p>}
        </div>
      )}
    </div>
  )
}
