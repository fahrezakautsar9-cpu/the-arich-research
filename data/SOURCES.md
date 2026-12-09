# Data Sources and Definitions

All series stored in `public/data/market.json` are fetched via `scripts/fetch_data.py` from public endpoints without forward-filling missing dates.

## 1. Foreign Exchange (`ecb_fx`)
- **Source:** European Central Bank (ECB) reference rates via Frankfurter (`https://api.frankfurter.dev/v1/`)
- **Unit:** Local currency per 1 USD (derived from ECB EUR reference rates; positive change = local currency depreciation against USD). These are reference cross rates, not Bank Indonesia JISDOR or intraday spot quotes.
- **Series:** `usdidr` (Rupiah Indonesia), `usdmyr` (Ringgit Malaysia), `usdthb` (Baht Thailand), `usdphp` (Peso Filipina), `usdsgd` (Dolar Singapura), `usdkrw` (Won Korea Selatan), `usdinr` (Rupee India).

## 2. Global Macro Indicators (`fred`)
- **Source:** Federal Reserve Economic Data (`https://fred.stlouisfed.org/`)
- **Series:**
  - `broad_usd` (`DTWEXBGS`): Nominal Broad U.S. Dollar Index (index).
  - `us10y` (`DGS10`): Market Yield on U.S. Treasury Securities at 10-Year Constant Maturity (percent).

## 3. Equity Indexes, Futures & Crypto (`yahoo`)
- **Source:** Yahoo Finance historical daily closes (`https://finance.yahoo.com/`)
- **Series:** `ihsg` (`^JKSE`), `sp500` (`^GSPC`), `klse` (`^KLSE`), `nikkei` (`^N225`), `bitcoin_usd` (`BTC-USD`, USD), `gold_futures_usd` (`GC=F`, continuous COMEX front-month futures in USD per troy ounce, not retail gold per gram).

## 4. Spot Gold Cross-Check (`xaus_spot`)
- **Source:** XAUS API (`https://xaus.com/api/v1/history`)
- **Series:** `gold_spot_recent_usd` (USD per troy ounce). Only first-party observations starting from the feed's `first_party_from` date (`2026-11-24`) are retained; older mixed backfill is excluded.
