"""Reproducible descriptive analysis for the Rupiah Under Pressure dashboard.

Usage: python scripts/analyze.py [public/data/market.json] [public/data/analysis.json]
Only observed prices are used. Missing dates are not forward-filled.
"""

from __future__ import annotations

import json
import math
import statistics
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
ASEAN_PEERS = ("usdmyr", "usdthb", "usdphp", "usdsgd")
ASIA_EXTRA = ("usdkrw", "usdinr")
ASSETS = ("ihsg", "sp500", "klse", "nikkei", "bitcoin_usd", "gold_futures_usd")
WINDOWS = {"1m": 30, "3m": 90, "1y": 365, "ytd": None, "all": None}


def _valid_points(raw: list) -> dict[date, float]:
    points: dict[date, float] = {}
    for item in raw:
        try:
            day = date.fromisoformat(item[0])
            value = float(item[1])
        except (ValueError, TypeError, IndexError):
            continue
        if math.isfinite(value) and value > 0:
            points[day] = value
    return points


def _pct(value: float, base: float) -> float:
    return 100 * (value / base - 1)


def _round(value: float | None, digits: int = 2) -> float | None:
    return round(value, digits) if value is not None and math.isfinite(value) else None


def _corr(a: list[float], b: list[float]) -> float | None:
    if len(a) < 20 or len(a) != len(b):
        return None
    ma, mb = statistics.mean(a), statistics.mean(b)
    da = [v - ma for v in a]
    db = [v - mb for v in b]
    denominator = math.sqrt(sum(v * v for v in da) * sum(v * v for v in db))
    return sum(x * y for x, y in zip(da, db)) / denominator if denominator else None


def _window_start(key: str, latest: date, all_start: date) -> date:
    if key == "ytd":
        return max(date(latest.year, 1, 1), all_start)
    if key == "all":
        return all_start
    return max(latest - timedelta(days=WINDOWS[key]), all_start)


def _group_sensitivity(
    series: dict[str, dict[date, float]], peers: tuple[str, ...], start: date, end: date
) -> dict | None:
    if not peers or any(not series.get(sid) for sid in ("usdidr", *peers)):
        return None
    common = set.intersection(*(set(series[sid]) for sid in ("usdidr", *peers)))
    days = sorted(day for day in common if start <= day <= end)
    if len(days) < 2:
        return None
    first, last = days[0], days[-1]
    idr = _pct(series["usdidr"][last], series["usdidr"][first])
    median = statistics.median(_pct(series[sid][last], series[sid][first]) for sid in peers)
    return {
        "start": first.isoformat(), "end": last.isoformat(), "peer_count": len(peers),
        "idr_change_pct": _round(idr), "peer_median_change_pct": _round(median),
        "relative_gap_pp": _round(idr - median),
    }


def _asset_changes(series: dict[str, dict[date, float]], labels: dict[str, str], start: date, end: date) -> list[dict]:
    results = []
    for sid in ASSETS:
        observed = series.get(sid, {})
        days = sorted(day for day in observed if start <= day <= end)
        if len(days) < 2:
            continue
        first, last = days[0], days[-1]
        results.append({"id": sid, "label": labels.get(sid, sid),
                        "start": first.isoformat(), "end": last.isoformat(),
                        "change_pct": _round(_pct(observed[last], observed[first]))})
    return results


def _analyze_window(
    key: str,
    latest: date,
    series: dict[str, dict[date, float]],
    labels: dict[str, str],
    peers: tuple[str, ...],
) -> dict:
    fx_ids = ("usdidr", *peers)
    # Common observed FX dates avoid comparing different closing sessions.
    common = set.intersection(*(set(series[sid]) for sid in fx_ids))
    start = _window_start(key, latest, min(common))
    days = sorted(day for day in common if start <= day <= latest)
    if len(days) < 2:
        return {"start": start.isoformat(), "end": latest.isoformat(),
                "observations": len(days), "summary": {}, "peer_changes": [], "points": []}

    first, last = days[0], days[-1]
    fx_bases = {sid: series[sid][first] for sid in fx_ids}
    dollar_days = sorted(day for day in days if day in series.get("broad_usd", {}))
    yield_days = sorted(day for day in days if day in series.get("us10y", {}))
    dollar_base = series["broad_usd"][dollar_days[0]] if dollar_days else None
    yield_base = series["us10y"][yield_days[0]] if yield_days else None
    points = []
    for day in days:
        idr = _pct(series["usdidr"][day], fx_bases["usdidr"])
        peer = statistics.median(_pct(series[sid][day], fx_bases[sid]) for sid in peers)
        usd_value = series.get("broad_usd", {}).get(day)
        yield_value = series.get("us10y", {}).get(day)
        # On a holiday in the source market, show a gap instead of a carried value.
        points.append({
            "date": day.isoformat(),
            "idr_pct": _round(idr),
            "peer_median_pct": _round(peer),
            "relative_gap_pp": _round(idr - peer),
            "broad_usd_pct": _round(_pct(usd_value, dollar_base)) if usd_value is not None and dollar_base else None,
            "us10y_change_bp": _round((yield_value - yield_base) * 100) if yield_value is not None and yield_base is not None else None,
        })

    peer_changes = [
        {"id": sid, "label": labels.get(sid, sid.upper()),
         "change_pct": _round(_pct(series[sid][last], fx_bases[sid]))}
        for sid in peers
    ]
    idr_change = _pct(series["usdidr"][last], fx_bases["usdidr"])
    peer_change = statistics.median(_pct(series[sid][last], fx_bases[sid]) for sid in peers)
    ordered_peers = sorted(peer_changes, key=lambda item: item["change_pct"])

    # Correlations use day-to-day log changes on coincident observations only.
    idr_returns, peer_returns, dollar_idr, dollar_returns = [], [], [], []
    for previous, current in zip(days, days[1:]):
        idr_return = math.log(series["usdidr"][current] / series["usdidr"][previous])
        peer_return = statistics.median(
            math.log(series[sid][current] / series[sid][previous]) for sid in peers
        )
        idr_returns.append(idr_return)
        peer_returns.append(peer_return)
        if previous in series.get("broad_usd", {}) and current in series.get("broad_usd", {}):
            dollar_idr.append(idr_return)
            dollar_returns.append(math.log(series["broad_usd"][current] / series["broad_usd"][previous]))

    last_dollar_day = dollar_days[-1] if dollar_days else None
    last_yield_day = yield_days[-1] if yield_days else None
    summary = {
        "idr_change_pct": _round(idr_change),
        "peer_median_change_pct": _round(peer_change),
        "relative_gap_pp": _round(idr_change - peer_change),
        "peer_weaker_count": sum(item["change_pct"] > 0 for item in peer_changes),
        "peer_count": len(peers),
        "best_peer": ordered_peers[0],
        "worst_peer": ordered_peers[-1],
        "idr_rank_weakness": 1 + sum(item["change_pct"] > idr_change for item in peer_changes),
        "broad_usd_change_pct": _round(_pct(series["broad_usd"][last_dollar_day], dollar_base)) if last_dollar_day else None,
        "broad_usd_asof": last_dollar_day.isoformat() if last_dollar_day else None,
        "us10y_change_bp": _round((series["us10y"][last_yield_day] - yield_base) * 100) if last_yield_day else None,
        "us10y_asof": last_yield_day.isoformat() if last_yield_day else None,
        "correlation_idr_peer": _round(_corr(idr_returns, peer_returns)),
        "correlation_idr_usd": _round(_corr(dollar_idr, dollar_returns)),
        "correlation_observations_peer": len(idr_returns),
        "correlation_observations_usd": len(dollar_idr),
    }
    return {
        "start": first.isoformat(), "end": last.isoformat(),
        "observations": len(days), "summary": summary,
        "peer_changes": peer_changes, "points": points,
        "sensitivity": {
            "asean": _group_sensitivity(series, peers, start, latest),
            "broader_asia": _group_sensitivity(series, (*peers, *ASIA_EXTRA), start, latest),
        },
        "assets": _asset_changes(series, labels, first, last),
    }


def analyze(data: dict) -> dict:
    series = {item["id"]: _valid_points(item.get("points", [])) for item in data.get("series", [])}
    labels = {item["id"]: item.get("label", item["id"]) for item in data.get("series", [])}
    peers = tuple(sid for sid in ASEAN_PEERS if series.get(sid))
    missing = [sid for sid in ("usdidr", *ASEAN_PEERS[:3]) if not series.get(sid)]
    if missing:
        raise ValueError(f"Required FX series missing or empty: {', '.join(missing)}")
    common = set.intersection(*(set(series[sid]) for sid in ("usdidr", *peers)))
    if len(common) < 2:
        raise ValueError("Not enough common observed FX dates for comparison")
    latest = max(common)
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "data_generated_at": data.get("generated_at"),
        "default_period": "3m",
        "methodology": {
            "fx_quote": "Local currency units per 1 USD; positive change means depreciation against USD.",
            "peer_group": list(peers),
            "sensitivity_group": list((*peers, *ASIA_EXTRA)) if all(series.get(sid) for sid in ASIA_EXTRA) else None,
            "peer_benchmark": "Median cumulative percentage change of available ASEAN peers from the first common observed date in each selected window.",
            "relative_gap": "IDR cumulative percentage change minus peer median, in percentage points.",
            "correlation": "Pearson correlation of coincident daily log changes; descriptive, not causal.",
            "missing_dates": "FX comparisons use dates observed for IDR and every default peer currency. No prices are imputed.",
            "interpretation": "Relative gaps and correlations do not attribute causality to global or domestic policy.",
        },
        "periods": {key: _analyze_window(key, latest, series, labels, peers) for key in WINDOWS},
    }


def main() -> None:
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public/data/market.json"
    target = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "public/data/analysis.json"
    result = analyze(json.loads(source.read_text(encoding="utf-8")))
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {target} ({len(result['periods']['all']['points'])} aligned FX observations)")


if __name__ == "__main__":
    main()
