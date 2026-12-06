#!/usr/bin/env python3
"""Split a stacked single-sheet AMC file (schemes between 'SCHEME CODE..STARTS'/'..ENDS' markers,
as UTI publishes) into one sheet per scheme, so parse_amc_excel.py can read it.
Usage: python scripts/split_stacked.py in.xlsx out.xlsx
"""
import re
import sys

import openpyxl


def main(src, dst):
    ws = openpyxl.load_workbook(src, read_only=True, data_only=True).worksheets[0]
    out = openpyxl.Workbook()
    out.remove(out.active)
    cur, n = None, 0
    for row in ws.iter_rows(values_only=True):
        first = next((c for c in row if c is not None), None)
        if isinstance(first, str) and first.strip().upper().endswith("STARTS"):
            n += 1
            cur = out.create_sheet(f"S{n}")
            continue
        if isinstance(first, str) and first.strip().upper().endswith("ENDS"):
            cur = None
            continue
        if cur is None:
            continue
        if isinstance(first, str) and first.upper().startswith("SCHEME:"):
            name = re.sub(r"^SCHEME:\s*", "", first, flags=re.I).strip().rstrip(".")
            row = (name,) + tuple(row[1:])
        cur.append(list(row))
    out.save(dst)
    print(f"{n} schemes -> {dst}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
