"""
ENGINE A: Property valuation model.

Two models are trained on transaction prices (never on asking prices):

1. HEDONIC BASELINE (transparent). A linear regression on log(₹/sq ft).
   Each coefficient reads directly as "this feature changes price by X%".
   That's what we use to EXPLAIN a valuation to a user.

2. GRADIENT-BOOSTED TREES (XGBoost). Learns non-linear patterns
   (e.g. "top floor matters more in tall buildings"). Usually more accurate
   but harder to explain.

The prediction is a blend: 70% XGBoost + 30% hedonic (in log space).
Accuracy is measured on a 20% hold-out set the models never saw during training.

To replace the model later (e.g. with CatBoost, or more data), change `train()`
and keep `predict_psf()`'s output format. Nothing else in the platform changes.
"""
from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge
from sklearn.model_selection import train_test_split
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from ..models import ModelVersion
from . import datastore
from .features import FACTOR_LABELS, build_features

MODEL_DIR = Path(__file__).resolve().parents[2] / "data" / "models"
W_XGB, W_HED = 0.7, 0.3

try:
    from xgboost import XGBRegressor

    def _make_gbm():
        return XGBRegressor(n_estimators=500, max_depth=5, learning_rate=0.04, subsample=0.85,
                            colsample_bytree=0.85, min_child_weight=3, reg_lambda=1.0, random_state=7, n_jobs=2)
    GBM_NAME = "XGBoost"
except ImportError:  # graceful fallback if xgboost can't be installed
    from sklearn.ensemble import HistGradientBoostingRegressor

    def _make_gbm():
        return HistGradientBoostingRegressor(max_iter=500, learning_rate=0.05, random_state=7)
    GBM_NAME = "HistGradientBoosting"

_bundle: dict | None = None


def _metrics(y_true_psf, y_pred_psf, areas) -> dict:
    err = np.abs(y_pred_psf - y_true_psf)
    ape = err / y_true_psf
    return {
        "mae_psf": round(float(err.mean()), 1),
        "mae_value_inr": round(float((err * areas).mean()), -2),
        "mdape_pct": round(float(np.median(ape) * 100), 2),
        "within_10pct": round(float((ape <= 0.10).mean() * 100), 1),
    }


def train(db: Session, register: bool = True) -> dict:
    """Train both models, measure accuracy, save to disk and register the version in the DB.

    register=False rebuilds the saved model file without recording a new version. It is used when
    the file is missing (e.g. a free cloud server that forgets its files on restart) but the
    training data and the active version in the database are unchanged.
    """
    data = datastore.load(db, force=True)
    txn = data["txn"].copy()
    loc_ids = sorted(data["localities"]["locality_id"].tolist())
    X = build_features(txn, loc_ids)
    y = np.log(txn["psf"].values)

    X_tr, X_te, y_tr, y_te, idx_tr, idx_te = train_test_split(X, y, txn.index, test_size=0.2, random_state=7)
    hed = Ridge(alpha=0.5).fit(X_tr, y_tr)
    gbm = _make_gbm().fit(X_tr, y_tr)

    p_hed, p_gbm = hed.predict(X_te), gbm.predict(X_te)
    p_ens = W_XGB * p_gbm + W_HED * p_hed
    areas = txn.loc[idx_te, "carpet_area"].values
    actual = np.exp(y_te)
    metrics = {
        "baseline_hedonic": _metrics(actual, np.exp(p_hed), areas),
        "gbm": _metrics(actual, np.exp(p_gbm), areas),
        "ensemble": _metrics(actual, np.exp(p_ens), areas),
        "test_rows": int(len(y_te)),
        "note": "Measured on SYNTHETIC hold-out data. This is not real-world accuracy.",
    }
    # Prediction-interval calibration: the spread of hold-out errors by property type.
    resid = pd.Series(y_te - p_ens, index=idx_te)
    types = txn.loc[idx_te, "property_type"]
    q_global = (float(resid.quantile(0.10)), float(resid.quantile(0.90)))
    q_by_type = {}
    for t, r in resid.groupby(types):
        q_by_type[t] = (float(r.quantile(0.10)), float(r.quantile(0.90))) if len(r) >= 25 else q_global
    # Interval coverage check (should be about 80%)
    lo = np.array([q_by_type.get(t, q_global)[0] for t in types])
    hi = np.array([q_by_type.get(t, q_global)[1] for t in types])
    metrics["interval_80_coverage_pct"] = round(float(((resid.values >= lo) & (resid.values <= hi)).mean() * 100), 1)

    # Refit on all data for production use (standard practice once metrics are recorded).
    hed_full = Ridge(alpha=0.5).fit(X, y)
    gbm_full = _make_gbm().fit(X, y)

    active = None if register else db.scalars(
        select(ModelVersion).where(ModelVersion.engine == "valuation", ModelVersion.is_active.is_(True))).first()
    if active is None:
        register = True
        n_existing = db.scalar(select(ModelVersion.id).order_by(ModelVersion.id.desc())) or 0
        version = f"val-v{n_existing + 1}-{GBM_NAME.lower()}"
    else:
        version = active.version
    bundle = {
        "version": version, "hedonic": hed_full, "gbm": gbm_full, "columns": list(X.columns),
        "locality_ids": loc_ids, "q_global": q_global, "q_by_type": q_by_type, "metrics": metrics,
        "trained_at": datetime.now(timezone.utc).isoformat(), "training_rows": int(len(X)),
        # reference feature values for explanations (a "typical" property)
        "reference": X.median().to_dict(),
    }
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, MODEL_DIR / "valuation_active.joblib")

    if register:
        db.execute(update(ModelVersion).where(ModelVersion.engine == "valuation").values(is_active=False))
        db.add(ModelVersion(version=version, engine="valuation",
                            algorithm=f"Ensemble: {int(W_XGB*100)}% {GBM_NAME} + {int(W_HED*100)}% hedonic ridge (log ₹/sqft)",
                            metrics=metrics, training_rows=len(X), is_active=True))
        db.commit()
    global _bundle
    _bundle = bundle
    return bundle


def get_model(db: Session) -> dict:
    global _bundle
    if _bundle is None:
        path = MODEL_DIR / "valuation_active.joblib"
        _bundle = joblib.load(path) if path.exists() else train(db, register=False)
    return _bundle


def _subject_frame(subject: dict, when=None) -> pd.DataFrame:
    row = {k: subject.get(k) for k in datastore.PROP_COLS}
    row["date"] = pd.Timestamp(when or datastore.AS_OF)
    return pd.DataFrame([row])


def predict_psf(bundle: dict, subject: dict) -> dict:
    X = build_features(_subject_frame(subject), bundle["locality_ids"])[bundle["columns"]]
    lh, lg = float(bundle["hedonic"].predict(X)[0]), float(bundle["gbm"].predict(X)[0])
    return {"hedonic_psf": float(np.exp(lh)), "gbm_psf": float(np.exp(lg)),
            "model_psf": float(np.exp(W_XGB * lg + W_HED * lh))}


def hedonic_log_diff(bundle: dict, a: dict, b: dict, when=None) -> float:
    """Log-price difference between two properties caused by their *attributes* only
    (same locality and date). Used to adjust comparable sales to the subject."""
    cols = bundle["columns"]
    fa = build_features(_subject_frame(a, when), bundle["locality_ids"])[cols].iloc[0]
    fb = build_features(_subject_frame({**b, "locality_id": a.get("locality_id")}, when),
                        bundle["locality_ids"])[cols].iloc[0]
    coef = pd.Series(bundle["hedonic"].coef_, index=cols)
    mask = ~(coef.index.str.startswith("loc_") | (coef.index == "t_years"))
    return float(((fa - fb) * coef)[mask].sum())


def explain_factors(bundle: dict, subject: dict) -> list[dict]:
    """How each attribute moves this property's ₹/sq ft vs. a typical property in the data
    (from the transparent hedonic model)."""
    cols = bundle["columns"]
    X = build_features(_subject_frame(subject), bundle["locality_ids"])[cols].iloc[0]
    ref = pd.Series(bundle["reference"])[cols]
    coef = pd.Series(bundle["hedonic"].coef_, index=cols)
    out = []
    for col, label in FACTOR_LABELS.items():
        eff = float(coef[col] * (X[col] - ref[col]))
        if abs(eff) > 0.004:
            out.append({"factor": label, "impact_pct": round((np.exp(eff) - 1) * 100, 1)})
    for col in cols:
        if col.startswith(("type_", "furn_", "cond_")) and X[col] == 1:
            group = {"type_": "Property type", "furn_": "Furnishing", "cond_": "Condition"}[col[:5]]
            out.append({"factor": f"{group}: {col.split('_', 1)[1]}",
                        "impact_pct": round((np.exp(float(coef[col])) - 1) * 100, 1)})
    return sorted(out, key=lambda f: -abs(f["impact_pct"]))
