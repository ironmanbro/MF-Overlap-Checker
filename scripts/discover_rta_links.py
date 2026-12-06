#!/usr/bin/env python3
"""Discover downloadable portfolio-disclosure files (.xlsx/.xls/.zip/.pdf) on a list of pages.

Built for the central hubs (KFintech, CAMS, AMFI's portfolio-disclosure page) and any AMC page.
It opens each page in a normal headless browser, waits for it to render, expands tabs/accordions
that mention "portfolio", and records every file link. It does NOT solve CAPTCHAs, rotate IPs or
fake fingerprints: a page that shows a bot challenge is reported as 'blocked' and skipped.

Usage:
    pip install playwright && python -m playwright install chromium
    python scripts/discover_rta_links.py                     # built-in hub list
    python scripts/discover_rta_links.py URL [URL ...]       # your own pages
Output: raw/discovery.json  (page -> status + file links), plus a summary on screen.
"""
import json
import re
import sys
from pathlib import Path

from playwright.sync_api import TimeoutError as PWTimeout
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "raw" / "discovery.json"

HUBS = [
    "https://www.amfiindia.com/online-center/portfolio-disclosure",
    "https://mfs.kfintech.com/",
    "https://www.camsonline.com/",
    "https://www.zerodhafundhouse.com/resources/disclosures/portfolio-disclosures",
]
FILE_RE = re.compile(r"\.(xlsx?|zip|pdf|csv)(\?|$)", re.I)
BLOCK_RE = re.compile(r"(access denied|captcha|verify you are human|bot detection|perfdrive|request unsuccessful|attention required)", re.I)
EXPAND_RE = re.compile(r"(portfolio|monthly|disclosure)", re.I)


def file_links(page):
    return page.eval_on_selector_all(
        "a[href]",
        "els => els.map(a => [a.innerText.trim().slice(0, 90), a.href])",
    )


def probe(page, url):
    res = {"status": "ok", "files": [], "pages_linked": []}
    try:
        resp = page.goto(url, wait_until="domcontentloaded", timeout=45000)
        page.wait_for_timeout(2500)
    except PWTimeout:
        return {"status": "timeout", "files": [], "pages_linked": []}
    except Exception as e:  # network error, TLS, etc.
        return {"status": f"error: {str(e)[:80]}", "files": [], "pages_linked": []}
    if resp is not None and resp.status in (401, 403, 429):
        return {"status": f"blocked (HTTP {resp.status})", "files": [], "pages_linked": []}
    body = (page.inner_text("body") or "")[:3000]
    if BLOCK_RE.search(body) and len(body) < 1500:
        return {"status": "blocked (bot challenge shown)", "files": [], "pages_linked": []}
    # open tabs / accordions whose label mentions portfolio, so lazy lists render
    for el in page.query_selector_all("button, [role=tab], summary, .accordion-header")[:60]:
        try:
            if EXPAND_RE.search((el.inner_text() or "")[:80]):
                el.click(timeout=800)
                page.wait_for_timeout(300)
        except Exception:
            pass
    seen = set()
    for text, href in file_links(page):
        if FILE_RE.search(href) and href not in seen:
            seen.add(href)
            res["files"].append({"text": text, "url": href})
        elif re.search(r"portfolio", text + href, re.I) and href.startswith("http") and href not in res["pages_linked"]:
            res["pages_linked"].append(href)
    res["pages_linked"] = res["pages_linked"][:60]
    return res


def main():
    urls = sys.argv[1:] or HUBS
    OUT.parent.mkdir(parents=True, exist_ok=True)
    results = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        ctx = browser.new_context(viewport={"width": 1366, "height": 900})
        page = ctx.new_page()
        for u in urls:
            r = probe(page, u)
            results[u] = r
            print(f"{r['status']:<32} files={len(r['files']):<4} portfolio-links={len(r['pages_linked']):<3} {u}")
        browser.close()
    OUT.write_text(json.dumps(results, indent=1), encoding="utf-8")
    print(f"\nSaved {OUT}. Next: download the files you want into raw/<amc>/ and run update_monthly.py")


if __name__ == "__main__":
    main()
