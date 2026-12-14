"""
ENGINE D: Rental estimation.

Method: rent per sq ft from comparable rental records (same locality and type,
last 24 months), normalised for furnishing, then applied to the subject's size.
The furnishing uplift itself is learned from the data, not hard-coded.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from . import datastore


def _furnishing_factors(r: pd.DataFrame) -> dict:
    rp = r.assign(rpsf=r["rent"] / r["carpet_area"])
    med = rp.groupby("furnishing")["rpsf"].median()
    base = med.get("Unfurnished", np.nan)
    if not np.isfinite(base):
        return {"Unfurnished": 1.0, "Semi-Furnished": 1.0, "Fully-Furnished": 1.0}
    return {k: float(med.get(k, base) / base) for k in ("Unfurnished", "Semi-Furnished", "Fully-Furnished")}


def estimate(data: dict, subject: dict, value: float) -> dict:
    if subject["property_type"] == "Plot":
        return {"available": False, "reason": "Plots generally don't generate rental income."}
    r: pd.DataFrame = data["rentals"]
    if r.empty:
        return {"available": False, "reason": "No rental data available."}
    cutoff = pd.Timestamp(datastore.AS_OF) - pd.DateOffset(months=24)
    recent = r[r["date"] >= cutoff]
    ff = _furnishing_factors(recent)
    pool = recent[(recent["property_type"] == subject["property_type"])
                  & (recent["locality_id"] == subject["locality_id"])]
    if subject["property_type"] == "Apartment" and subject.get("bhk"):
        near = pool[(pool["bhk"] - subject["bhk"]).abs() <= 1]
        pool = near if len(near) >= 5 else pool
    basis = "same locality and type, last 24 months"
    if len(pool) < 5:
        pool = recent[recent["property_type"] == subject["property_type"]]
        basis = "same property type across all localities (few local records: lower confidence)"
    if pool.empty:
        return {"available": False, "reason": "Not enough rental records for this property type."}

    norm = pool["rent"] / pool["carpet_area"] / pool["furnishing"].map(ff).fillna(1.0)
    f = ff.get(subject.get("furnishing") or "Unfurnished", 1.0)
    area = subject["carpet_area"]
    mid, lo, hi = (float(norm.quantile(q)) * area * f for q in (0.5, 0.25, 0.75))
    mid = round(mid, -2)
    return {
        "available": True,
        "monthly_rent": mid, "monthly_rent_low": round(lo, -2), "monthly_rent_high": round(hi, -2),
        "annual_rent": mid * 12,
        "gross_yield_pct": round(mid * 12 / value * 100, 2) if value else None,
        "rent_per_sqft": round(mid / area, 1),
        "sample_size": int(len(pool)), "basis": basis,
        "furnishing_uplift_pct": round((f - 1) * 100, 1),
        "data_label": "synthetic_demo",
    }
