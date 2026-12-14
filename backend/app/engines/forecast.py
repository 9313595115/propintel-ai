"""
ENGINE C: Future price scenarios (locality level).

IMPORTANT DESIGN CHOICE: we forecast LOCALITY price levels, not individual
properties. There is far too little data to forecast a single flat credibly.
A property's projected value = today's estimate × the locality scenario growth.

Method (deliberately simple and explainable):
1. Build a quarterly median ₹/sq ft index for the locality.
2. Fit a trend line to the last 5 years (log scale) → historical growth rate.
3. Blend with the city-wide long-run rate (60/40). Hot localities rarely
   sustain their peak growth forever (mean reversion).
4. Apply transparent, user-editable adjustments: infrastructure, interest
   rates, supply pressure, rental demand, employment growth.
5. Scenarios: conservative and optimistic = base ∓ a spread derived from the
   locality's own historical volatility.
6. Uncertainty band widens with the square root of time.

We also BACKTEST: pretend it's end-2024, forecast end-2026, and compare with
what the (synthetic) data shows. That's how forecast accuracy is tracked.

This is a scenario model, NOT a guarantee and NOT a trained time-series
model. With real multi-year registry data, it can be upgraded (e.g. to a
panel regression or a Bayesian structural time-series model) behind the same interface.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from . import datastore

DEFAULT_ASSUMPTIONS = {
    "infrastructure_impact_pp": 0.0,   # extra growth from new infrastructure, percentage points/yr
    "interest_rate_change_pp": 0.0,    # expected change in home-loan rates (pp)
    "employment_growth_pp": 0.0,       # extra growth from job creation (pp/yr)
    "use_supply_adjustment": True,
    "use_rental_demand_adjustment": True,
}
RATE_SENSITIVITY = -0.6   # assumption: +1pp loan rate → -0.6pp annual price growth
HORIZONS = (1, 3, 5)


def _trend(s: pd.Series, n_quarters: int = 20) -> tuple[float, float, int]:
    s = s.dropna().iloc[-n_quarters:]
    if len(s) < 4:
        return float("nan"), float("nan"), len(s)
    x = np.arange(len(s)) / 4.0
    y = np.log(s.values)
    slope, intercept = np.polyfit(x, y, 1)
    # annual volatility: std of year-on-year log changes
    yoy = np.diff(y[::4]) if len(y) >= 8 else np.diff(y) * 2
    sigma = float(np.std(yoy)) if len(yoy) > 1 else 0.05
    return float(np.exp(slope) - 1), max(sigma, 0.02), len(s)


def city_long_run(txn: pd.DataFrame) -> float:
    g, _, _ = _trend(datastore.quarterly_index(txn), n_quarters=100)
    return g if np.isfinite(g) else 0.05


def backtest(txn: pd.DataFrame, locality_id: int) -> dict | None:
    """Fit on data up to 2024-Q4, project 8 quarters, compare with the last observed quarter."""
    s = datastore.quarterly_index(txn, locality_id)
    cut = pd.Period("2024Q4")
    train, test = s[s.index <= cut], s[s.index > cut]
    if len(train) < 8 or len(test) < 4:
        return None
    g, _, _ = _trend(train)
    city = city_long_run(txn[txn["date"] <= cut.end_time])
    base = 0.6 * g + 0.4 * city
    yrs = (test.index[-1] - cut).n / 4.0
    pred = train.iloc[-1] * (1 + base) ** yrs
    actual = test.iloc[-1]
    return {"origin": str(cut), "target": str(test.index[-1]), "predicted_psf": round(float(pred)),
            "actual_psf": round(float(actual)), "error_pct": round(float((pred - actual) / actual * 100), 2)}


def locality_forecast(data: dict, locality_id: int, profile: dict | None = None,
                      start_value: float | None = None, assumptions: dict | None = None,
                      ptype: str = "Apartment") -> dict:
    a = {**DEFAULT_ASSUMPTIONS, **(assumptions or {})}
    txn = data["txn"]
    profile = profile or {}
    s = datastore.quarterly_index(txn, locality_id, ptype)
    if len(s) < 12 and ptype != "Apartment":
        s = datastore.quarterly_index(txn, locality_id, "Apartment")  # use the broader index
    hist_g, sigma, n = _trend(s)
    city_g = city_long_run(txn)
    limitations = []
    if n < 8 or not np.isfinite(hist_g):
        hist_g, sigma = city_g, 0.06
        limitations.append("Insufficient locality history: an ILLUSTRATIVE city-wide trend was used instead.")

    drivers = [
        {"driver": "Locality historical trend (5 yr, 60% weight)", "value_pp": round(hist_g * 60, 2)},
        {"driver": "City-wide long-run trend (40% weight)", "value_pp": round(city_g * 40, 2)},
    ]
    base = 0.6 * hist_g + 0.4 * city_g
    adj = 0.0
    if a["use_supply_adjustment"] and "supply_score" in profile:
        v = -(profile["supply_score"] - 60) / 100 * 1.0
        drivers.append({"driver": f"Supply pressure (supply index {profile['supply_score']}/100)", "value_pp": round(v, 2)})
        adj += v / 100
    if a["use_rental_demand_adjustment"] and "rental_demand" in profile:
        v = (profile["rental_demand"] - 7) * 0.3
        drivers.append({"driver": f"Rental demand (score {profile['rental_demand']}/10)", "value_pp": round(v, 2)})
        adj += v / 100
    for key, label, mult in (("infrastructure_impact_pp", "Infrastructure (your assumption)", 1.0),
                             ("interest_rate_change_pp", "Interest-rate change (your assumption)", RATE_SENSITIVITY),
                             ("employment_growth_pp", "Employment growth (your assumption)", 1.0)):
        v = float(a[key]) * mult
        if v:
            drivers.append({"driver": label, "value_pp": round(v, 2)})
            adj += v / 100
    base += adj
    spread = max(0.015, sigma * 0.8)
    cagr = {"conservative": base - spread - 0.005, "base": base, "optimistic": base + spread}

    start_psf = float(s.iloc[-1]) if len(s) else None
    sv = start_value or start_psf
    scenarios = {}
    for name, g in cagr.items():
        scenarios[name] = {"cagr_pct": round(g * 100, 2),
                           "values": {str(h): round(sv * (1 + g) ** h, -3 if start_value else 0) for h in HORIZONS}}
    band = {str(h): {"low": round(sv * np.exp(np.log1p(base) * h - 1.28 * sigma * np.sqrt(h)), -3 if start_value else 0),
                     "high": round(sv * np.exp(np.log1p(base) * h + 1.28 * sigma * np.sqrt(h)), -3 if start_value else 0)}
            for h in HORIZONS}
    path = [{"year": y, **{k: round(sv * (1 + g) ** y, 0) for k, g in cagr.items()},
             "band_low": round(sv * np.exp(np.log1p(base) * y - 1.28 * sigma * np.sqrt(y)), 0),
             "band_high": round(sv * np.exp(np.log1p(base) * y + 1.28 * sigma * np.sqrt(y)), 0)}
            for y in range(0, 6)]
    if n >= 24 and sigma < 0.04:
        conf = "Medium"   # capped at Medium: forecasts are inherently uncertain
    elif n >= 12:
        conf = "Low-Medium"
    else:
        conf = "Low"
    limitations += [
        "Scenario projections, not predictions. Future prices may fall outside every scenario.",
        "Based on SYNTHETIC demonstration data, not real Ahmedabad transactions.",
        "Does not model specific events (policy changes, project delays, legal issues).",
    ]
    return {
        "locality_id": locality_id, "property_type_index": ptype, "start_value": sv,
        "start_basis": "property estimate (₹)" if start_value else "locality median ₹/sq ft",
        "historical_cagr_pct": round(hist_g * 100, 2), "city_cagr_pct": round(city_g * 100, 2),
        "annual_volatility_pct": round(sigma * 100, 2), "quarters_of_history": n,
        "scenarios": scenarios, "base_band_80pct": band, "path": path, "drivers": drivers,
        "assumptions": a, "confidence_level": conf, "limitations": limitations,
        "history": [{"quarter": str(q), "psf": round(float(v))} for q, v in s.items()],
        "backtest": backtest(txn, locality_id), "data_label": "synthetic_demo",
        "model_version": "fcst-v1-trend-scenario",
    }
