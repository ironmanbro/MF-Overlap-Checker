# Mutual Fund Overlap Checker

Client-side React app (Vite + Tailwind v4) plus an optional Cloudflare Pages Function.
Search any Indian mutual fund, see its equity holdings, the stocks several funds share,
pairwise overlap, effective number of funds and look-through portfolio.
Educational only. No buy / sell / switch / hold views. Stocks are matched by ISIN.

## Run
```
npm install
npm run dev        # http://localhost:5173
npm test           # engine, export, search and API-normaliser tests
npm run build      # outputs dist/
```
Cloudflare Pages: build command `npm run build`, output directory `dist`. `functions/` is picked up automatically.

## How a fund's holdings are found (3 tiers)
1. `public/data/funds/<schemeCode>.json` (static files you generate, below).
2. `/api/holdings` Cloudflare Function. **Off by default.** Turn on by setting `HOLDINGS_API_URL` (with `{schemeCode}`), `HOLDINGS_API_KEY` (secret) and optionally `HOLDINGS_API_HOST` in Cloudflare. Check the provider's price and terms first. Results are cached 30 days.
3. Upload the AMC's monthly `.xlsx`/`.csv` (link to AMFI's Portfolio Disclosure page is shown in the app).

## Data pipeline (Python 3, free)
```
pip install -r scripts/requirements.txt
python scripts/sync_amfi.py                 # refresh public/data/schemes_master.json from AMFI NAVAll.txt
python scripts/parse_amc_excel.py FILE.xlsx --amc "HDFC Mutual Fund" --as-of 2026-10-31 --source-url <page you downloaded from>
```
`parse_amc_excel.py` treats each sheet as a scheme, keeps equity ISINs only, and writes one JSON per matching Direct/Regular Growth scheme code. Unmatched sheets are listed. Check each AMC's terms of use before automated downloading. Never commit API keys.

## Notes
- `src/data/sampleFunds.js` is illustrative, not real AMC data.
- `xlsx` comes from the SheetJS CDN tarball (the npm copy is outdated).

## Monthly update (manual, ~10th of each month)

Nothing updates by itself. Each month:

1. Download each AMC's monthly portfolio file(s) into `raw/<amc>/` (git-ignored). Folders: `hdfc`, `sbi`, `dsp`.
2. `python scripts/update_monthly.py` rewrites `public/data/funds/*.json`.
3. `npm test && npm run build`, then commit and deploy.

Coverage now (as of 2026-10-31): HDFC, SBI, DSP, Tata, PPFAS, UTI, Mirae, Axis, ABSL, Nippon (see counts in public/data/funds). Not collected: ICICI Pru (PDF-only filings), Kotak (bot protection), and the smaller AMCs.
Other schemes fall back to Tier 2 (off by default) or file upload. Legacy .xls: use scripts/xls_to_xlsx.py; stacked files (UTI): scripts/split_stacked.py.
Check each AMC's terms before publishing its data. Do not bypass bot protection.
