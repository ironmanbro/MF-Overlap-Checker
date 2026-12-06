#!/usr/bin/env python3
"""Parse every downloaded AMC file in raw/<amc-folder>/ into public/data/funds/.

Workflow each month (about the 10th):
  1. Download the AMC's monthly .xlsx files by hand from the AMC's disclosure page
     into raw/<folder>/  (raw/ is git-ignored).
  2. Run:  python scripts/update_monthly.py
Add a line to AMC_FOLDERS for each AMC you collect. The folder name is yours to pick;
the AMC name must match AMFI's list exactly (see public/data/schemes_master.json).
"""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PARSER = ROOT / "scripts" / "parse_amc_excel.py"

# folder -> (AMFI AMC name, page the files were downloaded from)
AMC_FOLDERS = {
    "hdfc": ("HDFC Mutual Fund", "https://www.hdfcfund.com/statutory-disclosure/portfolio/monthly-portfolio"),
    "sbi": ("SBI Mutual Fund", "https://www.sbimf.com/portfolios"),
    "dsp": ("DSP Mutual Fund", "https://www.dspim.com/mandatory-disclosures/portfolio-disclosures"),
    "uti": ("UTI Mutual Fund", "https://www.utimf.com/downloads/consolidate-all-portfolio-disclosure"),
    "mirae": ("Mirae Asset Mutual Fund", "https://www.miraeassetmf.co.in/downloads/portfolio"),
    "axis": ("Axis Mutual Fund", "https://www.axismf.com/statutory-disclosures"),
    "absl": ("Aditya Birla Sun Life Mutual Fund", "https://mutualfund.adityabirlacapital.com/forms-and-downloads/portfolio"),
    "nippon": ("Nippon India Mutual Fund", "https://mf.nipponindiaim.com/investor-service/downloads/factsheet-portfolio-and-other-disclosures"),
    "motilal": ("Motilal Oswal Mutual Fund", "https://www.motilaloswalmf.com/download/month-end-portfolio"),
    "icici": ("ICICI Prudential Mutual Fund", "https://www.icicipruamc.com/downloads/portfolio"),
    "tata": ("Tata Mutual Fund", "https://www.tatamutualfund.com/schemes-related/portfolio"),
    "ppfas": ("PPFAS Mutual Fund", "https://amc.ppfas.com/downloads/portfolio-disclosure/"),
}


def main():
    # Fallback month-end for files that carry no date, e.g.  python scripts/update_monthly.py 2026-10-31
    as_of = sys.argv[1] if len(sys.argv) > 1 else ""
    extra = ["--as-of", as_of] if as_of else []
    failed = 0
    for folder, (amc, url) in AMC_FOLDERS.items():
        files = sorted((ROOT / "raw" / folder).glob("*.xls*"))
        pdfs = sorted((ROOT / "raw" / folder).glob("*.pdf"))
        if pdfs:
            print(f"[{folder}] parsing {len(pdfs)} PDF(s) for {amc}")
            r = subprocess.run([sys.executable, str(ROOT / "scripts" / "parse_amc_pdf.py"), *map(str, pdfs), "--amc", amc, "--source-url", url, *extra])
            failed += r.returncode != 0
        if not files and pdfs:
            continue
        if not files:
            print(f"[{folder}] no files in raw/{folder}/, skipping")
            continue
        print(f"[{folder}] parsing {len(files)} file(s) for {amc}")
        r = subprocess.run([sys.executable, str(PARSER), *map(str, files), "--amc", amc, "--source-url", url, *extra])
        failed += r.returncode != 0
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
