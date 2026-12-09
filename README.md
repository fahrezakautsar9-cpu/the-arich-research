# The Arich Research — Rupiah dan Tekanan Global

**Global Shock or Indonesia-Specific Risk?** An interactive, source-dated comparison of the rupiah with four ASEAN currencies, a wider Asian sensitivity group, and global market indicators.

The core question is whether a selected period of rupiah weakness coincided with peer currency depreciation, and how much rupiah performance diverged from those peers. The dashboard is descriptive. It does not estimate a causal share attributable to any government, policy, or global event.

## Run locally

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. For a static production build, run `npm run build`; the generated `dist/` directory can be served by a static host.

## Refresh the data

Requires Python 3.11+.

```bash
python -m pip install -r requirements-data.txt
python scripts/fetch_data.py
python scripts/analyze.py
```

The included `public/data/market.json` is a dated snapshot, not a live quote feed. Refresh it before publishing a new market claim. `analysis.json` is derived from that snapshot. Data are fetched from ECB reference rates via Frankfurter, FRED, Yahoo Finance historical charts, and a short XAU/USD spot cross-check from XAUS. The FX series are **ECB-derived USD cross rates, not Bank Indonesia JISDOR**. The main long-history gold series is **GC=F futures**, not spot or Indonesian retail gold. See [source definitions](data/SOURCES.md) and [methodology](docs/METHODOLOGY.md).

## Dashboard guide

- **Overview:** six charts covering FX, peer ranking, relative gap, broad USD, other markets, and gold levels, followed by a period-specific conclusion.
- **Rupiah vs Peers:** Indonesia and four ASEAN peers on a common percentage-change scale, plus a wider Asian sensitivity check.
- **Global Markets:** index and asset context within the selected window, with each asset's own observed start and end dates.
- **What Drives It?:** associations with broad USD and US Treasury yield, with explicit non-causal wording.
- **Data & Method:** a worked calculation for the selected period, checks, data catalog, sources, and limitations.

The main comparison uses only dates observed for IDR and all four ASEAN peers. An increase in a local-currency-per-USD quote means that currency depreciated. The peer benchmark is the median of MYR, THB, PHP, and SGD percentage changes from the same base date. A sensitivity view adds KRW and INR. The rupiah-minus-peer difference is reported in percentage points. It is **not** a measured domestic causal effect.

## Project files

- `scripts/fetch_data.py`: fetch and normalize market observations.
- `scripts/analyze.py`: calculate aligned window summaries and descriptive correlations.
- `public/data/`: dated dashboard snapshots.
- `src/`: responsive dashboard.
- `docs/PRODUCT_BRIEF.md`: product and editorial decisions.
- `docs/METHODOLOGY.md`: formulas, alignment, and interpretation limits.
- `docs/DESIGN_REFERENCES.md`: visual and interaction references for the editorial dashboard.

## Sharing

This is an educational portfolio project. Cite the original data producers when sharing charts. Review upstream market-data reuse terms before redistributing raw data or deploying the dashboard commercially; Yahoo Finance's underlying data may carry licensing restrictions.
