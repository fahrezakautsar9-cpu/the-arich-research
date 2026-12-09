"""Refresh the public, dated market snapshot used by the dashboard.

Run: python scripts/fetch_data.py
All observations are real source observations. Missing dates are left missing.
"""

from __future__ import annotations

import csv
import io
import json
from datetime import datetime, timedelta
from pathlib import Path
from urllib.parse import quote
from zoneinfo import ZoneInfo

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "data" / "market.json"
START = "2024-01-01"
AS_OF = datetime.now(ZoneInfo("Asia/Jakarta")).date() - timedelta(days=1)
END = AS_OF + timedelta(days=1)
SESSION = requests.Session()
SESSION.headers.update({"User-Agent": "RupiahUnderPressurePortfolio/1.0 (public research dashboard)"})
SESSION.mount("https://", HTTPAdapter(max_retries=Retry(total=3, backoff_factor=1, status_forcelist=[429, 500, 502, 503, 504])))


def get(url: str, **params) -> requests.Response:
    response = SESSION.get(url, params=params or None, timeout=30)
    response.raise_for_status()
    return response


def series(id_: str, label: str, unit: str, source: str, points: list[list]) -> dict:
    # Some vendor chart feeds emit two observations for one local calendar date.
    # Keep the last supplied observation, then sort on the canonical date.
    by_date = {p[0]: p[1] for p in points if p[1] is not None and START <= p[0] <= AS_OF.isoformat()}
    points = [[date, value] for date, value in sorted(by_date.items())]
    if not points:
        raise ValueError(f"No observations for {id_}")
    return {"id": id_, "label": label, "unit": unit, "source": source, "points": points}


def ecb_fx() -> list[dict]:
    url = f"https://api.frankfurter.dev/v1/{START}..{END.isoformat()}"
    payload = get(url, base="USD", symbols="IDR,MYR,THB,PHP,SGD,KRW,INR").json()
    dates = payload["rates"]
    specs = [
        ("usdidr", "Rupiah Indonesia", "IDR per USD", "IDR"),
        ("usdmyr", "Ringgit Malaysia", "MYR per USD", "MYR"),
        ("usdthb", "Baht Thailand", "THB per USD", "THB"),
        ("usdphp", "Peso Filipina", "PHP per USD", "PHP"),
        ("usdsgd", "Dolar Singapura", "SGD per USD", "SGD"),
        ("usdkrw", "Won Korea Selatan", "KRW per USD", "KRW"),
        ("usdinr", "Rupee India", "INR per USD", "INR"),
    ]
    return [series(id_, label, unit, "ecb_fx", [[date, float(rates[symbol])] for date, rates in dates.items() if symbol in rates]) for id_, label, unit, symbol in specs]


def fred(id_: str, label: str, unit: str, code: str) -> dict:
    url = "https://fred.stlouisfed.org/graph/fredgraph.csv"
    reader = csv.DictReader(io.StringIO(get(url, id=code, cosd=START).text))
    points = []
    for row in reader:
        value = row.get(code, ".")
        if value not in (".", "", None):
            points.append([row["observation_date"], float(value)])
    return series(id_, label, unit, "fred", points)


def yahoo(id_: str, label: str, unit: str, symbol: str) -> dict:
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{quote(symbol, safe='')}"
    response = get(url, period1=int(datetime(2024, 1, 1).timestamp()), period2=int(datetime.combine(END, datetime.min.time()).timestamp()), interval="1d")
    chart = response.json()["chart"]
    if chart["error"]:
        raise RuntimeError(f"Yahoo chart error for {symbol}: {chart['error']}")
    result = chart["result"][0]
    zone = ZoneInfo(result["meta"].get("exchangeTimezoneName", "UTC"))
    closes = result["indicators"]["quote"][0]["close"]
    points = []
    for stamp, value in zip(result["timestamp"], closes):
        if value is not None:
            points.append([datetime.fromtimestamp(stamp, zone).date().isoformat(), round(float(value), 6)])
    return series(id_, label, unit, "yahoo", points)


def gold_spot_recent() -> dict:
    """Use only xaus.com's first-party observations, not its mixed historical backfill."""
    payload = get("https://xaus.com/api/v1/history").json()
    first_party_from = payload.get("first_party_from")
    if not first_party_from:
        raise ValueError("Gold spot feed did not identify first-party coverage")
    points = [[row["d"], float(row["c"])] for row in payload["points"]
              if first_party_from <= row["d"] <= AS_OF.isoformat()]
    result = series("gold_spot_recent_usd", "Gold spot (recent)",
                    "USD per troy ounce", "xaus_spot", points)
    result["first_party_from"] = first_party_from
    return result


def main() -> None:
    rows = ecb_fx()
    rows += [
        fred("broad_usd", "Broad US Dollar Index", "index", "DTWEXBGS"),
        fred("us10y", "US Treasury 10Y Yield", "percent", "DGS10"),
    ]
    rows += [
        yahoo("ihsg", "IHSG", "index", "^JKSE"),
        yahoo("sp500", "S&P 500", "index", "^GSPC"),
        yahoo("klse", "FTSE Bursa Malaysia KLCI", "index", "^KLSE"),
        yahoo("nikkei", "Nikkei 225", "index", "^N225"),
        yahoo("bitcoin_usd", "Bitcoin", "USD", "BTC-USD"),
        yahoo("gold_futures_usd", "Gold Futures", "USD per troy ounce", "GC=F"),
    ]
    rows.append(gold_spot_recent())
    payload = {
        "generated_at": datetime.now(ZoneInfo("Asia/Jakarta")).isoformat(timespec="seconds"),
        "period_start": START,
        "as_of": AS_OF.isoformat(),
        "sources": [
            {"id": "ecb_fx", "name": "ECB reference rates via Frankfurter", "url": "https://frankfurter.dev/providers/ecb/", "note": "USD cross rates derived from ECB euro reference rates; not BI JISDOR or intraday spot."},
            {"id": "fred", "name": "Federal Reserve Economic Data", "url": "https://fred.stlouisfed.org/", "note": "Broad nominal USD index and 10-year US Treasury yield."},
            {"id": "yahoo", "name": "Yahoo Finance historical charts", "url": "https://finance.yahoo.com/", "note": "Daily closing index and asset prices; gold is a futures contract, not physical gold spot."},
            {"id": "xaus_spot", "name": "XAUS recent XAU/USD spot observations", "url": "https://xaus.com/api/", "note": "Only observations since the feed's first_party_from date are used. Recent spot cross-check; shorter history than GC=F."},
        ],
        "series": rows,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for item in rows:
        print(f"{item['id']:20} {len(item['points']):5}  {item['points'][0][0]} — {item['points'][-1][0]}")
    print(f"Wrote {OUT}")


if __name__ == "__main__":
    main()
