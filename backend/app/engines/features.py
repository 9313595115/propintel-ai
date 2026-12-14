"""
Feature engineering: turning a property description into numbers a model can learn from.

Example: "3 BHK, 12 years old, 8th floor of 14, semi-furnished" becomes
  bhk=3, age=12, floor_ratio=0.57, furn_semi=1, ...

The SAME function is used for training and for predicting, so a model always
sees inputs in exactly the format it learned from (a common source of ML bugs).
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from ..models import CONDITIONS, FURNISHING, PROPERTY_TYPES
from ..synthetic import AMENITIES, START

NUMERIC = ["log_area", "bhk_f", "age", "floor_ratio", "is_ground", "is_top", "total_floors_f",
           "parking_f", "n_amenities", "t_years"]


def build_features(df: pd.DataFrame, locality_ids: list[int]) -> pd.DataFrame:
    """df needs property columns plus 'date'. Returns a purely numeric feature table."""
    X = pd.DataFrame(index=df.index)
    area = df["carpet_area"].astype(float)
    X["log_area"] = np.log(area)
    X["bhk_f"] = df["bhk"].fillna(0).astype(float)
    X["age"] = df["building_age"].fillna(0).astype(float)
    tf = df["total_floors"].fillna(0).astype(float)
    fl = df["floor"].fillna(0).astype(float)
    X["floor_ratio"] = np.where(tf > 1, fl / tf.replace(0, 1), 0.0)
    X["is_ground"] = ((fl == 0) & (tf > 1)).astype(float)
    X["is_top"] = ((fl == tf) & (tf > 1)).astype(float)
    X["total_floors_f"] = tf
    X["parking_f"] = df["parking"].fillna(0).clip(0, 3).astype(float)
    X["n_amenities"] = df["amenities"].apply(lambda a: len(a) if isinstance(a, list) else 0).astype(float)
    X["t_years"] = (pd.to_datetime(df["date"]) - pd.Timestamp(START)).dt.days / 365.25
    # One-hot encode categories with FIXED category lists so columns never shift.
    for t in PROPERTY_TYPES[1:]:  # Apartment = reference category
        X[f"type_{t}"] = (df["property_type"] == t).astype(float)
    for f in FURNISHING[1:]:
        X[f"furn_{f}"] = (df["furnishing"] == f).astype(float)
    for c in CONDITIONS:
        if c != "Good":  # Good = reference
            X[f"cond_{c}"] = (df["condition"] == c).astype(float)
    for lid in locality_ids[1:]:
        X[f"loc_{lid}"] = (df["locality_id"] == lid).astype(float)
    return X


# Human-readable names for explaining model factors.
FACTOR_LABELS = {
    "log_area": "Unit size", "age": "Building age", "floor_ratio": "Floor level", "is_ground": "Ground floor",
    "is_top": "Top floor", "parking_f": "Covered parking", "n_amenities": "Amenities",
    "total_floors_f": "Building height", "bhk_f": "Bedroom count",
}
AMENITY_LIST = AMENITIES
