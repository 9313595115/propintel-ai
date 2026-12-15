"""
Market data store: loads price observations from the database into pandas
DataFrames that every engine shares.

Why in memory? The prototype has a few thousand rows, so analysis in pandas is
instant and easy to read. At production scale this becomes SQL/PostGIS queries
behind the same functions, and the engines won't notice the difference.
"""
from __future__ import annotations

import math
import threading
from datetime import date

import numpy as np
import pandas as pd
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Listing, Locality, Property, RentalRecord, Transaction

_lock = threading.Lock()
_cache: dict | None = None

# The analysis "as of" date. In production this would be date.today().
# Fixed so the synthetic demo is reproducible.
AS_OF = date(2026, 12, 1)

PROP_COLS = ["property_type", "locality_id", "bhk", "carpet_area", "building_age", "floor", "total_floors",
             "furnishing", "condition", "parking", "amenities", "latitude", "longitude", "project_id"]


def _prop_dict(p: Property) -> dict:
    return {c: getattr(p, c) for c in PROP_COLS} | {"property_id": p.id}


def analytics_mode() -> str:
    """'synthetic' or 'real': which price data feeds analytics and the model (see config.analytics_data)."""
    from ..config import get_settings
    mode = get_settings().analytics_data.strip().lower()
    return mode if mode in ("synthetic", "real") else "synthetic"


def _keep(df: pd.DataFrame, mode: str) -> pd.DataFrame:
    """Real and synthetic data are never mixed in one analysis."""
    if df.empty or "price_type" not in df:
        return df
    mask = df["price_type"] == "synthetic_demo"
    return df[mask if mode == "synthetic" else ~mask].reset_index(drop=True)


def load(db: Session, force: bool = False) -> dict:
    """Return {'txn','listings','rentals','localities'} DataFrames (cached).
    Only one kind of data is returned, synthetic OR real, never both (see analytics_mode)."""
    global _cache
    with _lock:
        if _cache is not None and not force:
            return _cache
        txn_rows = db.execute(select(Transaction, Property).join(Property)).all()
        txn = pd.DataFrame([
            _prop_dict(p) | {"price": t.price, "psf": t.price_per_sqft, "date": t.transaction_date,
                             "price_type": t.price_type}
            for t, p in txn_rows
        ])
        lst_rows = db.execute(select(Listing, Property).join(Property, Listing.property_id == Property.id)).all()
        listings = pd.DataFrame([
            _prop_dict(p) | {"price": l.asking_price, "psf": l.price_per_sqft, "date": l.listed_date,
                             "price_type": l.price_type}
            for l, p in lst_rows
        ])
        rentals = pd.DataFrame([
            {"locality_id": r.locality_id, "property_type": r.property_type, "bhk": r.bhk,
             "carpet_area": r.carpet_area, "furnishing": r.furnishing, "rent": r.monthly_rent,
             "date": r.observed_date, "price_type": r.price_type}
            for r in db.scalars(select(RentalRecord))
        ])
        locs = pd.DataFrame([
            {"locality_id": l.id, "name": l.name, "slug": l.slug, "lat": l.latitude, "lon": l.longitude}
            for l in db.scalars(select(Locality))
        ])
        mode = analytics_mode()
        txn, listings, rentals = _keep(txn, mode), _keep(listings, mode), _keep(rentals, mode)
        for df in (txn, listings, rentals):
            if not df.empty:
                df["date"] = pd.to_datetime(df["date"])
        _cache = {"txn": txn, "listings": listings, "rentals": rentals, "localities": locs}
        return _cache


def invalidate() -> None:
    global _cache
    with _lock:
        _cache = None


def haversine_km(lat1, lon1, lat2, lon2):
    """Distance between two map points in km (works on numbers or numpy arrays)."""
    r = 6371.0
    p1, p2 = np.radians(lat1), np.radians(lat2)
    dphi, dl = p2 - p1, np.radians(np.asarray(lon2) - lon1)
    a = np.sin(dphi / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(dl / 2) ** 2
    return 2 * r * np.arcsin(np.sqrt(a))


def quarterly_index(txn: pd.DataFrame, locality_id: int | None = None, ptype: str = "Apartment") -> pd.Series:
    """
    Median ₹/sq ft per quarter (a simple locality price index).
    Medians are used instead of averages so a few unusual sales don't distort the trend.
    Smoothed with a 2-quarter rolling mean to reduce noise from small samples.
    """
    df = txn[txn["property_type"] == ptype]
    if locality_id is not None:
        df = df[df["locality_id"] == locality_id]
    if df.empty:
        return pd.Series(dtype=float)
    s = df.groupby(df["date"].dt.to_period("Q"))["psf"].median().sort_index()
    return s.rolling(2, min_periods=1).mean()


def index_ratio(series: pd.Series, from_date, to_date=AS_OF) -> float:
    """How much prices moved between two dates according to an index (used to time-adjust old sales)."""
    if series.empty:
        return 1.0
    f = pd.Period(pd.Timestamp(from_date), "Q")
    t = pd.Period(pd.Timestamp(to_date), "Q")
    s = series
    fv = s[s.index <= f].iloc[-1] if (s.index <= f).any() else s.iloc[0]
    tv = s[s.index <= t].iloc[-1] if (s.index <= t).any() else s.iloc[-1]
    r = float(tv / fv)
    return r if math.isfinite(r) and r > 0 else 1.0
