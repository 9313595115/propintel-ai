"""
Valuation pipeline: runs the engines in order and assembles one result.

  model (A) ─┐
             ├─▶ blended ₹/sq ft ─▶ value + interval + confidence
  comps (B) ─┘
  rental (D), forecast (C), scoring (E) use that value.

Blending rule: when there are ≥3 good comparables,
final = 65% model + 35% comparables (in log space). Otherwise the model alone is used
and the interval is widened.
"""
from __future__ import annotations

import numpy as np
from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import Locality
from . import comparables, datastore, forecast, rental, scoring, valuation

W_MODEL, W_COMPS = 0.65, 0.35


def _confidence(width_pct: float, n_comps: int, avg_sim: float, extrapolating: bool) -> tuple[float, str]:
    s = 100 - width_pct * 1.6
    s += 8 if (n_comps >= 5 and avg_sim >= 60) else (0 if n_comps >= 3 else -12)
    s -= 15 if extrapolating else 0
    s = float(max(5, min(95, s)))
    return s, ("High" if s >= 72 else "Medium" if s >= 52 else "Low")


def run_valuation(db: Session, subject: dict, asking_price: float | None = None) -> dict:
    bundle = valuation.get_model(db)
    data = datastore.load(db)
    loc: Locality = db.get(Locality, subject["locality_id"])
    profile = loc.profile or {}

    m = valuation.predict_psf(bundle, subject)
    comps = comparables.find(data, subject, bundle, k=6)
    c_psf = comparables.comps_psf(comps)
    if c_psf:
        psf = float(np.exp(W_MODEL * np.log(m["model_psf"]) + W_COMPS * np.log(c_psf)))
        method = f"{int(W_MODEL*100)}% ML model + {int(W_COMPS*100)}% comparable sales"
    else:
        psf = m["model_psf"]
        method = "ML model only (fewer than 3 comparable sales)"

    q_lo, q_hi = bundle["q_by_type"].get(subject["property_type"], bundle["q_global"])
    widen = 1.0 if len(comps) >= 3 else 1.3
    # Extrapolation check: is this property unlike anything in the training data?
    txn = data["txn"]
    same_type = txn[txn["property_type"] == subject["property_type"]]
    extrapolating = bool(len(same_type) < 30 or not (same_type["carpet_area"].quantile(0.02)
                                                      <= subject["carpet_area"] <= same_type["carpet_area"].quantile(0.98)))
    if extrapolating:
        widen *= 1.25
    area = subject["carpet_area"]
    value = round(psf * area, -3)
    lo = round(psf * np.exp(q_lo * widen) * area, -3)
    hi = round(psf * np.exp(q_hi * widen) * area, -3)
    width_pct = (hi - lo) / value * 100
    avg_sim = float(np.mean([c["similarity_pct"] for c in comps])) if comps else 0
    conf_score, conf = _confidence(width_pct, len(comps), avg_sim, extrapolating)

    gap = round((asking_price - value) / value * 100, 2) if asking_price else None
    verdict = None
    if gap is not None:
        verdict = ("Overpriced" if gap > 10 else "Slightly above estimate" if gap > 3
                   else "Fairly priced" if gap >= -3 else "Below estimate (potential value)" if gap >= -10
                   else "Well below estimate: verify why")
    rent = rental.estimate(data, subject, value)
    fc = forecast.locality_forecast(data, subject["locality_id"], profile, start_value=value,
                                    ptype="Apartment")
    risks = scoring.risk_flags(subject, gap, conf, profile, fc["annual_volatility_pct"])
    sc = scoring.score(rent.get("gross_yield_pct"), fc["scenarios"]["base"]["cagr_pct"], gap, conf_score, risks)

    # Suggested negotiation range: anchored on our estimate, never on the asking price.
    offer = {"opening_offer": round(value * 0.95, -4), "target_price": round(value, -4),
             "walk_away_above": round(hi, -4),
             "note": "Indicative negotiation anchors from the estimate range. Not advice."}

    loc_txn = txn[(txn["locality_id"] == subject["locality_id"]) & (txn["property_type"] == subject["property_type"])
                  & (txn["date"] >= np.datetime64(datastore.AS_OF) - np.timedelta64(365, "D"))]
    s = get_settings()
    return {
        "estimated_value": value, "min_value": lo, "max_value": hi, "interval": "80% prediction interval",
        "price_per_sqft": round(psf), "price_per_sqft_basis": "carpet area",
        "price_per_sqft_super_built_up": round(value / subject["super_built_up_area"]) if subject.get("super_built_up_area") else None,
        "asking_price": asking_price, "asking_gap_pct": gap, "pricing_verdict": verdict,
        "confidence_level": conf, "confidence_score": round(conf_score),
        "method": method,
        "model_components": {"ml_model_psf": round(m["model_psf"]), "xgboost_psf": round(m["gbm_psf"]),
                             "hedonic_baseline_psf": round(m["hedonic_psf"]),
                             "comparables_psf": round(c_psf) if c_psf else None},
        "comparables": comps, "factors": valuation.explain_factors(bundle, subject),
        "locality": {"id": loc.id, "name": loc.name, "city": loc.city,
                     "median_psf_12m": round(float(loc_txn["psf"].median())) if len(loc_txn) else None,
                     "sales_12m": int(len(loc_txn))},
        "rental": rent, "forecast": {k: fc[k] for k in ("scenarios", "base_band_80pct", "path", "confidence_level",
                                                        "historical_cagr_pct", "annual_volatility_pct", "drivers",
                                                        "limitations", "model_version")},
        "investment_score": sc, "risks": risks, "negotiation": offer,
        "model_version": bundle["version"], "data_as_of": datastore.AS_OF.isoformat(),
        "data_label": "synthetic_demo", "disclaimer": s.demo_data_notice,
    }
