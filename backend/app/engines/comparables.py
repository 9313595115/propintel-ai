"""
ENGINE B: Comparable property ("comps") retrieval.

This is how a human valuer works: find recent sales of similar properties nearby,
then adjust their prices for differences.

1. Candidates: same property type, sold in the last 36 months, same locality
   (nearby localities are added if there are too few).
2. Similarity score (0-100%) from differences in size, bedrooms, age, floor,
   distance and how recent the sale was.
3. Adjustments:
   a) Time: move the old sale price to today using the locality price index.
   b) Attributes: correct for size/age/floor/etc. differences using the
      hedonic model's coefficients.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from . import datastore
from .valuation import hedonic_log_diff


def find(data: dict, subject: dict, bundle: dict, k: int = 6) -> list[dict]:
    txn: pd.DataFrame = data["txn"]
    cutoff = pd.Timestamp(datastore.AS_OF) - pd.DateOffset(months=36)
    pool = txn[(txn["property_type"] == subject["property_type"]) & (txn["date"] >= cutoff)].copy()
    if pool.empty:
        return []
    same = pool[pool["locality_id"] == subject["locality_id"]]
    if len(same) < k:
        same = pool  # widen to all localities, the distance penalty will rank them lower
    pool = same.copy()

    lat, lon = subject.get("latitude"), subject.get("longitude")
    if lat is None or lon is None:
        loc = data["localities"].set_index("locality_id").loc[subject["locality_id"]]
        lat, lon = loc["lat"], loc["lon"]
    pool["distance_km"] = datastore.haversine_km(lat, lon, pool["latitude"].values, pool["longitude"].values)
    months_ago = (pd.Timestamp(datastore.AS_OF) - pool["date"]).dt.days / 30.4

    d = (np.abs(np.log(pool["carpet_area"] / subject["carpet_area"])) / 0.25
         + np.abs(pool["bhk"].fillna(0) - (subject.get("bhk") or 0)) / 1.0
         + np.abs(pool["building_age"].fillna(0) - (subject.get("building_age") or 0)) / 8.0
         + pool["distance_km"] / 2.5
         + months_ago / 24.0
         + (pool["locality_id"] != subject["locality_id"]) * 1.0)
    pool["similarity"] = np.exp(-d / 3.0)
    top = pool.nlargest(k, "similarity")

    out = []
    for _, r in top.iterrows():
        idx = datastore.quarterly_index(data["txn"], int(r["locality_id"]), r["property_type"])
        t_ratio = datastore.index_ratio(idx, r["date"])
        attr_adj = hedonic_log_diff(bundle, subject, r.to_dict())
        adj_psf = r["psf"] * t_ratio * np.exp(attr_adj)
        loc_name = data["localities"].set_index("locality_id").loc[int(r["locality_id"]), "name"]
        out.append({
            "property_id": r["property_id"], "locality": loc_name, "property_type": r["property_type"],
            "bhk": None if pd.isna(r["bhk"]) else int(r["bhk"]), "carpet_area": float(r["carpet_area"]),
            "building_age": int(r["building_age"] or 0),
            "floor": None if pd.isna(r["floor"]) else int(r["floor"]),
            "sale_date": r["date"].date().isoformat(), "sale_price": float(r["price"]),
            "sale_psf": round(float(r["psf"])), "time_adjustment_pct": round((t_ratio - 1) * 100, 1),
            "attribute_adjustment_pct": round((np.exp(attr_adj) - 1) * 100, 1),
            "adjusted_psf": round(float(adj_psf)), "distance_km": round(float(r["distance_km"]), 2),
            "similarity_pct": round(float(r["similarity"]) * 100), "price_type": r["price_type"],
            "lat": float(r["latitude"]), "lon": float(r["longitude"]),
        })
    return out


def comps_psf(comps: list[dict]) -> float | None:
    """Similarity-weighted median of adjusted ₹/sq ft."""
    if len(comps) < 3:
        return None
    vals = np.array([c["adjusted_psf"] for c in comps], dtype=float)
    w = np.array([c["similarity_pct"] for c in comps], dtype=float)
    order = np.argsort(vals)
    cw = np.cumsum(w[order]) / w.sum()
    return float(vals[order][np.searchsorted(cw, 0.5)])
