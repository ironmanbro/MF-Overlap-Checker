#!/usr/bin/env python3
"""Append each fund's current holdings to public/data/history/<schemeCode>.json under its as-of date.

Run it after update_monthly.py each month (safe to run twice: the same month is just overwritten).
Row format: [isin, stockName, weightPct, sector]. Also writes public/data/history/index.json (list of months).
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FUNDS = ROOT / "public" / "data" / "funds"
HIST = ROOT / "public" / "data" / "history"


def main():
    HIST.mkdir(parents=True, exist_ok=True)
    months, n = set(), 0
    for f in FUNDS.glob("*.json"):
        d = json.loads(f.read_text(encoding="utf-8"))
        as_of = d.get("asOfDate") or ""
        if not as_of or not d.get("holdings"):
            continue
        months.add(as_of)
        h = HIST / f.name
        cur = json.loads(h.read_text(encoding="utf-8")) if h.exists() else {}
        cur[as_of] = [[x["isin"], x["stockName"], round(x["weightPct"], 4), x.get("sector", "")] for x in d["holdings"]]
        h.write_text(json.dumps(cur, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        n += 1
    old = []
    idx = HIST / "index.json"
    if idx.exists():
        old = json.loads(idx.read_text(encoding="utf-8"))
    idx.write_text(json.dumps(sorted(set(old) | months)), encoding="utf-8")
    print(f"Snapshotted {n} funds; months: {sorted(set(old) | months)}")


if __name__ == "__main__":
    main()
