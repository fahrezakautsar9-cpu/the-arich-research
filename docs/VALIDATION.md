# Validation record — 9 December 2026 (Asia/Jakarta)

## Data integrity

- Snapshot cut-off: 8 December 2026, the last eligible Asia/Jakarta calendar date at extraction. This does not guarantee that every global venue's last quote is a final settlement.
- Seven FX series (IDR, MYR, THB, PHP, SGD, KRW, INR) each have 751 observations from 2 January 2024 to 8 December 2026 and no duplicate dates. The main peer calculation uses only the 751 dates observed in IDR and all four ASEAN peers.
- Supporting series carry their own last observation dates. Broad USD ends 4 December, US 10-year yield 7 December, and Bitcoin 7 December in the current snapshot. These lags are surfaced in the dashboard instead of forward filling.
- ECB-derived USD/IDR on 8 December is 18,398; [BI JISDOR](https://www.bi.go.id/id/statistik/informasi-kurs/jisdor/default.aspx) reports 18,380 for the same date. The approximately 0.10% difference is consistent with using distinct reference-rate methods and collection times. The dashboard identifies the ECB series accurately.
- Yahoo Finance IHSG close on 8 December is 5,352.618, matching the reported IDX close of approximately 5,352.62 in [Bisnis Indonesia](https://market.bisnis.com/read/20261208/7/2027873/ihsg-ditutup-melemah-01-ke-5352-saham-bren-hingga-bbri-terkoreksi).
- The gold chart is labeled `GC=F` COMEX futures. A separate XAU/USD spot cross-check keeps only 11 first-party observations from 24 November through 8 December. The two sources are not joined. Gold futures traded near US$3,515/oz on 20 November; this was a recent low, not the 8 December snapshot value. Source quotes may differ around the live session and futures contract roll.

## Calculation and interface

- `python scripts/analyze.py` generated the included analysis snapshot from the included market snapshot. For the 90-calendar-day window, IDR depreciation is 5.28%, the median MYR/THB/PHP/SGD depreciation is 2.55%, and the difference is 2.73 percentage points. All four peers weakened against USD in that window. Adding KRW and INR produces a 3.20 percentage point relative gap. These values appear in the dashboard.
- `npm run build` completed successfully on 9 December 2026. Vite reports a non-blocking large-bundle warning; a later optimization may split charting code.
- The dashboard was opened in a browser at desktop and phone-width viewports. The mobile sidebar is off-canvas until opened, and the document has no horizontal overflow at 390 px.
- The revised overview has six chart panels and a dated KPI row. The gold panel was opened after scrolling; no render or console error was observed. The data-method page now has a selected-period worked example, validation checks, a 16-series catalog, and source links.
- A browser crash on scroll was traced to a chart tooltip passing a non-date label into `Intl.DateTimeFormat`. Date formatting now validates inputs and falls back to the observation date; an error boundary provides a reload action if another render error occurs. After the fix, scrolling through Overview and opening Rupiah vs peers kept the content rendered. The redesigned layout was also checked at 390 px without horizontal overflow.

## Interpretation check

The observed peer movement is evidence of shared pressure during the selected period. The positive IDR-minus-peer gap also shows relative underperformance. Neither result assigns a causal fraction to global events or domestic political decisions. Gold futures, Bitcoin, and equity indexes are context panels and do not enter the FX peer calculation.
