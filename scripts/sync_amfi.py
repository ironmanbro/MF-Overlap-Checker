#!/usr/bin/env python3
"""Build public/data/schemes_master.json from AMFI's public NAVAll.txt.

Keeps open-ended equity, hybrid and equity-index schemes, Growth option only
(Direct and Regular plans). All options of one scheme share a portfolio, so
Growth is enough to identify a fund.

Usage:
    python scripts/sync_amfi.py
    python scripts/sync_amfi.py --input NAVAll.txt     # use a saved copy
Standard library only. Be polite: run at most once a day.
"""
import argparse
import json
import re
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

NAV_URL = "https://www.amfiindia.com/spages/NAVAll.txt"  # redirects to portal.amfiindia.com
USER_AGENT = "mf-overlap-checker/1.0 (educational project)"
OUT_DEFAULT = Path(__file__).resolve().parent.parent / "public" / "data" / "schemes_master.json"

CATEGORY_RE = re.compile(r"^Open Ended Schemes\((.+)\)\s*$", re.I)

# (broad group, pattern on the text inside the brackets)
KEEP = [
    ("Equity", re.compile(r"^Equity Schemes?\s*-\s*(.+)$", re.I)),
    ("Hybrid", re.compile(r"^Hybrid Schemes?\s*-\s*(.+)$", re.I)),
    ("Solution", re.compile(r"^Solution Oriented Schemes?\s*(?:\*+)?\s*-\s*(Retirement Fund|Children.s Fund)$", re.I)),
    ("Index", re.compile(r"^Index Funds\s*-\s*Equity Funds$", re.I)),
    ("Index", re.compile(r"^Other Scheme\s*-\s*Index Funds$", re.I)),
]


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=90) as r:  # follows redirects
        return r.read().decode("utf-8", errors="replace")


def classify(category_text: str):
    for group, rx in KEEP:
        m = rx.match(category_text.strip())
        if m:
            sub = m.group(1).strip() if m.groups() else "Index Fund"
            return group, sub
    return None


def clean_name(name: str) -> str:
    """Old files put plan/option inside the name. Strip it to get the base scheme name."""
    n = re.sub(r"\s*[-(]\s*(Direct|Regular)\s*Plan\s*\)?", "", name, flags=re.I)
    n = re.sub(r"\s*[-(]\s*Growth(\s*Option|\s*Plan)?\s*\)?", "", n, flags=re.I)
    return re.sub(r"\s{2,}", " ", n).strip(" -")


def parse(text: str):
    schemes = []
    category = None
    amc = None
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("Scheme Code;"):
            continue
        m = CATEGORY_RE.match(line)
        if m:
            category = classify(m.group(1))
            amc = None
            continue
        if ";" not in line:
            # AMC heading. Section labels such as "Close Ended Schemes(...)" are not AMCs.
            amc = None if re.match(r"^(Close Ended|Interval|Open Ended)", line, re.I) else line
            continue
        if category is None or not amc:
            continue
        parts = [p.strip() for p in line.split(";")]
        if len(parts) < 8 or not parts[0].isdigit():
            continue
        code, isin1, isin2, name, plan, option = parts[:6]
        if "growth" not in (option + " " + name).lower():
            continue
        plan_l = (plan + " " + name).lower()
        plan_norm = "Direct" if "direct" in plan_l else "Regular" if "regular" in plan_l else (plan or "Regular")
        group, sub = category
        schemes.append(
            {
                "schemeCode": code,
                "name": clean_name(name),
                "amc": amc or "",
                "plan": plan_norm,
                "category": f"{group} - {sub}",
                "isin": isin1 if isin1 not in ("-", "") else "",
            }
        )
    return schemes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", help="path to a saved NAVAll.txt (skips download)")
    ap.add_argument("--out", default=str(OUT_DEFAULT))
    args = ap.parse_args()

    text = Path(args.input).read_text(encoding="utf-8", errors="replace") if args.input else fetch(NAV_URL)
    schemes = parse(text)
    if len(schemes) < 500:
        sys.exit(f"Only {len(schemes)} schemes parsed. AMFI format may have changed; not overwriting {args.out}.")
    seen, unique = set(), []
    for s in schemes:
        if s["schemeCode"] not in seen:
            seen.add(s["schemeCode"])
            unique.append(s)
    unique.sort(key=lambda s: (s["amc"], s["name"], s["plan"]))
    out = {
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "https://www.amfiindia.com/spages/NAVAll.txt",
        "count": len(unique),
        "schemes": unique,
    }
    path = Path(args.out)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    amcs = {s["amc"] for s in unique}
    print(f"Wrote {len(unique)} schemes from {len(amcs)} AMCs to {path}")


if __name__ == "__main__":
    main()
