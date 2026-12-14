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


GOOD_COMP_SIMILARITY = 35   # % similarity below which a "comparable" is too different to rely on


def unusual_features(txn, subject: dict) -> list[str]:
    """Plain-language reasons why this property is unlike the data the model learned from.

    Each reason widens the range and lowers confidence, so the platform never sounds sure
    about a property it has little evidence for.
    """
    t = subject["property_type"]
    same = txn[txn["property_type"] == t]
    reasons: list[str] = []
    if len(same) < 30:
        return [f"Very few {t} sales in the data ({len(same)})"]
    area = subject["carpet_area"]
    a_lo, a_hi = same["carpet_area"].quantile(0.02), same["carpet_area"].quantile(0.98)
    if not a_lo <= area <= a_hi:
        reasons.append(f"Size {area:,.0f} sq ft is outside the usual {t.lower()} range ({a_lo:,.0f}–{a_hi:,.0f} sq ft)")
    age = subject.get("building_age") or 0
    age_hi = same["building_age"].max()
    if t != "Plot" and age > age_hi + 2:
        reasons.append(f"Building age {age} years is older than any {t.lower()} in the data (max {age_hi:.0f})")
    bhk = subject.get("bhk")
    if bhk and same["bhk"].notna().any() and (same["bhk"] == bhk).sum() < 20:
        reasons.append(f"Very few {bhk} BHK {t.lower()} sales in the data")
    fl = subject.get("floor")
    fl_hi = same["floor"].max()
    if fl is not None and fl_hi == fl_hi and fl > fl_hi:   # fl_hi == fl_hi skips NaN
        reasons.append(f"Floor {fl} is higher than any sale in the data (max {fl_hi:.0f})")
    local = same[same["locality_id"] == subject["locality_id"]]
    if len(local) < 25:
        reasons.append(f"Only {len(local)} {t.lower()} sales in this locality")
    return reasons


def _confidence(width_pct: float, n_good_comps: int, avg_sim: float, n_unusual: int) -> tuple[float, str]:
    s = 100 - width_pct * 1.6
    s += 8 if (n_good_comps >= 5 and avg_sim >= 60) else (0 if n_good_comps >= 3 else -12)
    s -= min(45, 15 * n_unusual)
    s = float(max(5, min(95, s)))
    level = "High" if s >= 72 else "Medium" if s >= 52 else "Low"
    # Hard caps: an unusual property can never be rated High; two or more reasons means Low.
    if n_unusual >= 2:
        level, s = "Low", min(s, 45.0)
    elif n_unusual == 1 and level == "High":
        level, s = "Medium", min(s, 65.0)
    return s, level


def run_valuation(db: Session, subject: dict, asking_price: float | None = None) -> dict:
    bundle = valuation.get_model(db)
    data = datastore.load(db)
    loc: Locality = db.get(Locality, subject["locality_id"])
    profile = loc.profile or {}

    m = valuation.predict_psf(bundle, subject)
    comps = comparables.find(data, subject, bundle, k=6)
    good = [c for c in comps if c["similarity_pct"] >= GOOD_COMP_SIMILARITY]
    c_psf = comparables.comps_psf(good) if len(good) >= 3 else None
    if c_psf:
        psf = float(np.exp(W_MODEL * np.log(m["model_psf"]) + W_COMPS * np.log(c_psf)))
        method = f"{int(W_MODEL*100)}% ML model + {int(W_COMPS*100)}% comparable sales"
    else:
        psf = m["model_psf"]
        method = "ML model only (fewer than 3 sufficiently similar sales)"

    q_lo, q_hi = bundle["q_by_type"].get(subject["property_type"], bundle["q_global"])
    widen = 1.0 if len(good) >= 3 else 1.3
    # Typicality check: is this property unlike the data the model learned from?
    txn = data["txn"]
    unusual = unusual_features(txn, subject)
    widen *= min(2.2, 1.3 ** len(unusual))
    area = subject["carpet_area"]
    value = round(psf * area, -3)
    lo = round(psf * np.exp(q_lo * widen) * area, -3)
    hi = round(psf * np.exp(q_hi * widen) * area, -3)
    width_pct = (hi - lo) / value * 100
    avg_sim = float(np.mean([c["similarity_pct"] for c in good])) if good else 0
    conf_score, conf = _confidence(width_pct, len(good), avg_sim, len(unusual))

    gap = round((asking_price - value) / value * 100, 2) if asking_price else None
    verdict = None
    implausible_ask = gap is not None and (gap > 150 or gap < -60)
    if implausible_ask:
        verdict = "Check the asking price: it is very far from the estimate"
    elif gap is not None:
        verdict = ("Overpriced" if gap > 10 else "Slightly above estimate" if gap > 3
                   else "Fairly priced" if gap >= -3 else "Below estimate (potential value)" if gap >= -10
                   else "Well below estimate: verify why")
    rent = rental.estimate(data, subject, value)
    fc = forecast.locality_forecast(data, subject["locality_id"], profile, start_value=value,
                                    ptype="Apartment")
    score_gap = None if implausible_ask else gap   # don't let a typo in the asking price drive the score
    risks = scoring.risk_flags(subject, score_gap, conf, profile, fc["annual_volatility_pct"])
    if implausible_ask:
        risks.insert(0, {"level": "high", "title": "Asking price looks unrealistic",
                         "detail": f"The asking price is {gap:+.0f}% versus the estimate. Check for a typo (lakh vs crore) "
                                   "or ask the seller what explains the difference."})
    if unusual:
        risks.insert(0, {"level": "high" if len(unusual) >= 2 else "medium", "title": "Unusual property for our data",
                         "detail": "; ".join(unusual) + ". The estimate is less reliable: treat it as a wide range "
                                   "and get a professional valuation."})
    sc = scoring.score(rent.get("gross_yield_pct"), fc["scenarios"]["base"]["cagr_pct"], score_gap, conf_score, risks)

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
        "method": method, "unusual_features": unusual,
        "good_comparables": len(good),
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
