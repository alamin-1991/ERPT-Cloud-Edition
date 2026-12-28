# PJPK Preview Width — v1.2.62

The PJPK RPT preview used the shared document table but did not define a complete 10-column width map. The preview now applies a PJPK-only `<colgroup>` whose percentages sum to 100%: 6, 14, and eight columns at 10% each.

The `.rpt-document-shell-pjpk`, `.rpt-document-table-wrap-pjpk`, and `.rpt-document-table-pjpk` rules force the table to use the full available document width. At viewport widths up to 900px, the table keeps a 1180px minimum canvas and scrolls horizontally, avoiding unreadable narrow columns.

The print/PDF document uses the same weights. No parsing, data, template workbook, or meeting-row logic was modified.
