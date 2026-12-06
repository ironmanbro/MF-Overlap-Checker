#!/usr/bin/env python3
"""Turn AMC monthly-portfolio .xlsx files into per-scheme JSON for the app.

Each worksheet is treated as one scheme. The script finds the header row,
keeps equity-share ISINs only, merges duplicate ISINs, and writes
public/data/funds/<schemeCode>.json for every Direct/Regular Growth scheme code
that matches the sheet's scheme name in schemes_master.json.

Usage:
    python scripts/parse_amc_excel.py FILE.xlsx [FILE2.xlsx ...] \
        --amc "HDFC Mutual Fund" --as-of 2026-10-31 \
        --source-url https://www.hdfcfund.com/...
Needs: pip install -r scripts/requirements.txt
Weights in the output are the raw "% to NAV" values; the app rescales to 100%.
Sheets that cannot be matched to a scheme are listed so you can fix names by hand.
"""
import argparse
import difflib
import json
import re
import sys
from datetime import datetime
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent.parent
MASTER = ROOT / "public" / "data" / "schemes_master.json"
OUT_DIR = ROOT / "public" / "data" / "funds"

# Equity-share ISIN: IN + issuer code + security type 01 + 3. Excludes INF (fund units), debt (07/08...), REITs (25), DUMMY placeholders.
EQUITY_ISIN = re.compile(r"^IN(?!F)[A-Z0-9]{5}01[A-Z0-9]{3}$")
MONTHS = "january february march april may june july august september october november december".split()


def norm(v):
    return re.sub(r"\s+", " ", str(v if v is not None else "")).strip().lower()


def base_name(name: str) -> str:
    n = norm(name)
    n = re.sub(r"\b(portfolio statement|monthly portfolio|portfolio of|scheme|statement of)\b", " ", n)
    n = re.sub(r"\bas (on|at)\b.*$", " ", n)
    n = re.sub(r"\b(direct|regular)( plan)?\b|\bgrowth( option| plan)?\b|\bidcw\b|\(.*?\)|[-_]", " ", n)
    n = n.replace("&", " and ")
    n = re.sub(r"[^a-z0-9 ]", " ", n)
    return re.sub(r"\s+", " ", n).strip()


def find_header(rows):
    for r, row in enumerate(rows[:80]):
        cells = [norm(c) for c in row]
        isin = next((i for i, c in enumerate(cells) if re.search(r"\bisin\b", c)), None)
        if isin is None:
            continue
        weight = next((i for i, c in enumerate(cells) if re.search(r"%.*(nav|aum)|(nav|aum).*%|% to net|net assets|% of|weight", c)), None)
        if weight is None:
            continue
        name = next((i for i, c in enumerate(cells) if i != isin and re.search(r"instrument|security|company|stock|issuer|name", c) and "isin" not in c), isin)
        sector = next((i for i, c in enumerate(cells) if i not in (isin, name) and re.search(r"sector|industry", c)), None)
        return r, isin, name, weight, sector
    return None


def find_as_of(rows, extra_text=""):
    text = " ".join(str(c) for row in rows[:12] for c in row if c is not None) + " | " + extra_text
    m = re.search(r"(\d{1,2})[\s-]+(" + "|".join(x[:3] for x in MONTHS) + r")[a-z]*[\s,-]+(\d{4})", text, re.I)
    if m:
        d, mon, y = int(m.group(1)), [x[:3] for x in MONTHS].index(m.group(2).lower()) + 1, int(m.group(3))
        return f"{y:04d}-{mon:02d}-{d:02d}"
    m = re.search(r"(\d{4})-(\d{2})-(\d{2})", text)
    if m:
        return f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
    m = re.search(r"(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})", text)
    if m:
        try:
            return datetime(int(m.group(3)), int(m.group(2)), int(m.group(1))).strftime("%Y-%m-%d")
        except ValueError:
            pass
    return ""


def title_candidates(rows, sheet_name):
    """Every longish text cell near the top, plus the part before any '(' (AMC titles carry a long description)."""
    out = []
    for row in rows[:10]:
        for c in row:
            t = clean_text(c)
            if len(t) > 8 and not re.fullmatch(r"[\d\W]+", t):
                out.append(t)
                head = t.split("(")[0].strip()
                if head and head != t:
                    out.append(head)
    out.append(sheet_name)
    return out


def clean_text(v):
    t = re.sub(r"[� ]+", " ", str(v or ""))
    t = re.sub(r"[£€¥§†‡*^#@]+\s*$", "", t.strip())  # footnote marks like Ltd.£
    return re.sub(r"\s+", " ", t).strip()


def to_float(v):
    if isinstance(v, (int, float)):
        return float(v)
    s = re.sub(r"[%,\s]", "", str(v or ""))
    try:
        return float(s)
    except ValueError:
        return None


def parse_sheet(rows):
    h = find_header(rows)
    if not h:
        return None
    hr, ci, cn, cw, cs = h
    merged = {}
    for row in rows[hr + 1:]:
        if ci >= len(row) or cw >= len(row):
            continue
        isin = str(row[ci] or "").strip().upper()
        w = to_float(row[cw])
        if not EQUITY_ISIN.match(isin) or w is None or w <= 0:
            continue
        e = merged.setdefault(isin, {"stockName": clean_text(row[cn]) or isin, "isin": isin,
                                     "sector": clean_text(row[cs]) if cs is not None and cs < len(row) and row[cs] else "",
                                     "weightPct": 0.0})
        e["weightPct"] += w
    holdings = list(merged.values())
    if not holdings:
        return None
    sub = None
    for row in rows[hr + 1:]:
        if any(re.search(r"sub\s*total", norm(c)) for c in row[:5]) and cw < len(row):
            sub = to_float(row[cw])
            break
    got = sum(x["weightPct"] for x in holdings)
    if sub is not None and abs(got - sub) > 0.05 and abs(got * 100 - sub) > 0.05:
        print(f"  WARNING: parsed equity total {got:.2f} differs from the sheet's first Sub Total {sub:.2f} (rows with placeholder or non-equity ISINs are excluded)", file=sys.stderr)
    if sum(x["weightPct"] for x in holdings) <= 1.5:  # fractions, not percent
        for x in holdings:
            x["weightPct"] *= 100
    for x in holdings:
        x["weightPct"] = round(x["weightPct"], 6)
    holdings.sort(key=lambda x: -x["weightPct"])
    return holdings


def build_index(master):
    by_base = {}
    for s in master["schemes"]:
        by_base.setdefault(base_name(s["name"]), []).append(s)
    return by_base


def match(title, by_base, amc):
    key = base_name(title)
    cands = by_base.get(key)
    if not cands:
        pool = [k for k, v in by_base.items() if not amc or any(s["amc"].lower() == amc.lower() for s in v)]
        close = difflib.get_close_matches(key, pool, n=1, cutoff=0.9)
        cands = by_base.get(close[0]) if close else None
    if cands and amc:
        cands = [s for s in cands if s["amc"].lower() == amc.lower()] or None
    return cands


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("files", nargs="+")
    ap.add_argument("--amc", default="", help='exact AMC name as in AMFI, e.g. "HDFC Mutual Fund"')
    ap.add_argument("--as-of", default="", help="YYYY-MM-DD, used when a sheet has no date")
    ap.add_argument("--source-url", default="", help="page the file was downloaded from")
    ap.add_argument("--master", default=str(MASTER))
    ap.add_argument("--out", default=str(OUT_DIR))
    args = ap.parse_args()

    master = json.loads(Path(args.master).read_text(encoding="utf-8"))
    by_base = build_index(master)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    written, unmatched = 0, []

    for f in args.files:
        wb = load_workbook(f, read_only=True, data_only=True)
        for ws in wb.worksheets:
            rows = [list(r) for r in ws.iter_rows(values_only=True)]
            holdings = parse_sheet(rows)
            if not holdings:
                continue
            titles = title_candidates(rows, ws.title)
            title, cands = titles[0], None
            for t in titles:
                cands = match(t, by_base, args.amc)
                if cands:
                    title = t
                    break
            if not cands:
                unmatched.append(f"{Path(f).name} / {ws.title} -> '{title}' ({len(holdings)} holdings)")
                continue
            as_of = find_as_of(rows) or find_as_of([], Path(f).stem) or args.as_of
            for s in cands:
                payload = {
                    "schemeCode": s["schemeCode"],
                    "fundName": f'{s["name"]} - {s["plan"]} Plan - Growth',
                    "amcName": s["amc"],
                    "asOfDate": as_of,
                    "sourceUrl": args.source_url,
                    "holdings": holdings,
                }
                (out / f'{s["schemeCode"]}.json').write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
                written += 1
    print(f"Wrote {written} scheme files to {out}")
    if unmatched:
        print("Could not match these sheets to an AMFI scheme (check name or --amc):", file=sys.stderr)
        for u in unmatched:
            print("  " + u, file=sys.stderr)
    if written == 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
