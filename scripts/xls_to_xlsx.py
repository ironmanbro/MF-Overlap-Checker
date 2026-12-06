#!/usr/bin/env python3
"""Convert legacy .xls to .xlsx (values only) so parse_amc_excel.py can read it.
Usage: python scripts/xls_to_xlsx.py in.xls out.xlsx"""
import sys

import openpyxl
import xlrd


def main(src, dst):
    book = xlrd.open_workbook(src)
    out = openpyxl.Workbook()
    out.remove(out.active)
    for sh in book.sheets():
        ws = out.create_sheet(sh.name[:31])
        for r in range(sh.nrows):
            ws.append([sh.cell_value(r, c) for c in range(sh.ncols)])
    out.save(dst)
    print(f"{len(book.sheets())} sheets -> {dst}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
