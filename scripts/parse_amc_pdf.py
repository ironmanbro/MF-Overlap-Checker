#!/usr/bin/env python3
"""Parse AMC monthly-portfolio PDFs (for example ICICI Prudential's) into public/data/funds/<code>.json.

A PDF may hold many schemes. Each scheme block starts with a line that holds the AMC name, then the
scheme name, then 'Portfolio as on <date>'. Equity rows look like:
    Name of company   INE040A01034   Banks   123456   9876.54   7.21%   ...
Only equity-share ISINs are kept (IN + issuer + 01 + check, never INF fund units or debt).
Equity weights are rescaled to sum to 100%, like the other parsers.

Usage:
    python scripts/parse_amc_pdf.py raw/icici/*.pdf --amc "ICICI Prudential Mutual Fund" --source-url URL
Needs: pip install pdfplumber
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

import pdfplumber

sys.path.insert(0, str(Path(__file__).resolve().parent))
from parse_amc_excel import EQUITY_ISIN, MASTER, OUT_DIR, build_index, match  # noqa: E402

ISIN_RE = re.compile(r"\bIN[A-Z0-9]{10}\b")
PCT_RE = re.compile(r"(-?\d+(?:\.\d+)?)\s*%")
AS_ON_RE = re.compile(r"portfolio\s+as\s+(?:on|at)\s+([A-Za-z]+)\s+(\d{1,2})\s*,?\s*(\d{4})", re.I)


def parse_date(m):
    try:
        return datetime.strptime(f"{m.group(1)[:3]} {m.group(2)} {m.group(3)}", "%b %d %Y").strftime("%Y-%m-%d")
    except ValueError:
        return ""


def parse_row(line):
    """Return (isin, name, sector, pct) for an equity row, else None."""
    m = ISIN_RE.search(line)
    if not m or not EQUITY_ISIN.match(m.group(0)):
        return None
    pcts = PCT_RE.findall(line[m.end():])
    if not pcts:
        return None
    pct = float(pcts[0])
    if pct <= 0:
        return None
    name = line[: m.start()].strip(" -")
    rest = line[m.end():]
    sector = re.split(r"\s\d", rest.strip(), maxsplit=1)[0].strip()
    if sector.endswith("%") or re.fullmatch(r"[\d.,\s%-]*", sector):
        sector = ""
    return m.group(0), name, sector, pct


def iter_schemes(pdf, amc_hint):
    """Yield (title, as_of, rows) per scheme block, joining pages of the same scheme."""
    cur = None
    for page in pdf.pages:
        lines = (page.extract_text() or "").splitlines()
        for i, line in enumerate(lines):
            if amc_hint and amc_hint.lower() in line.strip().lower() and i + 1 < len(lines) and line.strip().lower().endswith("mutual fund"):
                nxt = lines[i + 1].strip()
                if nxt and not AS_ON_RE.search(nxt):
                    if cur and cur["title"] == nxt:
                        break  # continuation page, same scheme
                    if cur:
                        yield cur["title"], cur["as_of"], cur["rows"]
                    cur = {"title": nxt, "as_of": "", "rows": {}}
                    break
        if cur is None:
            continue
        for line in lines:
            d = AS_ON_RE.search(line)
            if d and not cur["as_of"]:
                cur["as_of"] = parse_date(d)
            r = parse_row(line)
            if r:
                isin, name, sector, pct = r
                e = cur["rows"].setdefault(isin, {"stockName": name or isin, "isin": isin, "sector": sector, "weightPct": 0.0})
                e["weightPct"] += pct
    if cur:
        yield cur["title"], cur["as_of"], cur["rows"]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("files", nargs="+")
    ap.add_argument("--amc", required=True, help='exact AMFI AMC name, e.g. "ICICI Prudential Mutual Fund"')
    ap.add_argument("--as-of", default="")
    ap.add_argument("--source-url", default="")
    ap.add_argument("--master", default=str(MASTER))
    ap.add_argument("--out", default=str(OUT_DIR))
    args = ap.parse_args()

    by_base = build_index(json.loads(Path(args.master).read_text(encoding="utf-8")))
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    amc_hint = re.sub(r"\s+Mutual Fund$", "", args.amc, flags=re.I)
    written, unmatched, equity_schemes = 0, [], 0
    for f in args.files:
        with pdfplumber.open(f) as pdf:
            for title, as_of, rows in iter_schemes(pdf, amc_hint):
                if not rows:
                    continue
                equity_schemes += 1
                total = sum(r["weightPct"] for r in rows.values())
                if total <= 0:
                    continue
                holdings = sorted(
                    ({**r, "weightPct": round(r["weightPct"] / total * 100, 6)} for r in rows.values()),
                    key=lambda x: -x["weightPct"],
                )
                cands = match(title, by_base, args.amc)
                if not cands:
                    unmatched.append(f"{Path(f).name} -> '{title}' ({len(holdings)} holdings, raw total {total:.1f}%)")
                    continue
                for s in cands:
                    payload = {
                        "schemeCode": s["schemeCode"],
                        "fundName": f'{s["name"]} - {s["plan"]} Plan - Growth',
                        "amcName": s["amc"],
                        "asOfDate": as_of or args.as_of,
                        "sourceUrl": args.source_url,
                        "holdings": holdings,
                    }
                    (out / f'{s["schemeCode"]}.json').write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
                    written += 1
    print(f"Wrote {written} scheme files to {out} ({equity_schemes} schemes with equity rows)")
    for u in unmatched:
        print("  unmatched: " + u, file=sys.stderr)
    if written == 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
