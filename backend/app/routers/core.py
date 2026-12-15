"""User-facing API: valuations, forecasts, investment, comparison, localities,
assistant, reports, saved properties, plans & subscriptions, dashboard."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..engines import datastore, explainer, forecast, investment
from ..engines import valuation as valuation_engine
from ..models import (
    CONDITIONS, FURNISHING, PROPERTY_TYPES, USABLE_LICENCES, DataSource, ForecastResult, GuidanceRate, Infrastructure,
    Locality, Plan, PriceIndexPoint, Project,
    ModelVersion, PropertyComparison, Report, SavedProperty, Subscription, User, ValuationResult,
)
from ..schemas import ChatIn, CompareIn, ForecastIn, PropertyIn, SaveIn, SubscribeIn
from ..security import active_plan, audit, check_valuation_quota, get_current_user, require_feature
from ..services import pdf_report
from ..services.valuations import create_valuation, get_owned, property_title, to_summary
from ..synthetic import AMENITIES

router = APIRouter(prefix="/api", tags=["platform"])
settings = get_settings()


# ---- Meta -------------------------------------------------------------------------------
@router.get("/meta")
def meta(db: Session = Depends(get_db)):
    return {
        "localities": [{"id": l.id, "name": l.name, "slug": l.slug, "city": l.city, "lat": l.latitude, "lon": l.longitude}
                       for l in db.scalars(select(Locality).order_by(Locality.name))],
        "projects": [{"name": p.name, "locality_id": p.locality_id} for p in db.scalars(select(Project).order_by(Project.name))],
        "property_types": PROPERTY_TYPES, "furnishing": FURNISHING, "conditions": CONDITIONS, "amenities": AMENITIES,
        "llm_enabled": settings.llm_enabled, "demo_notice": settings.demo_data_notice,
        "data_as_of": datastore.AS_OF.isoformat(),
    }


@router.get("/plans")
def plans(db: Session = Depends(get_db)):
    return [{"code": p.code, "name": p.name, "audience": p.audience, "price_inr": p.price_inr,
             "billing_period": p.billing_period, "features": p.features, "limits": p.limits}
            for p in db.scalars(select(Plan).where(Plan.is_active).order_by(Plan.sort_order))]


# ---- Dashboard -------------------------------------------------------------------------------
# Medium-level risks still worth flagging on the dashboard (all "high" risks are flagged).
ATTENTION_MEDIUM = {"Asking price above estimate", "Low valuation confidence", "Unusual property for our data"}
_SEVERITY = {"high": 0, "medium": 1, "info": 2}


def _attention(v: ValuationResult, current_model: str) -> list[dict]:
    """Items on a saved valuation that need the user's attention. Uses only what the
    valuation already stored (its risks, confidence, model version): nothing new is invented."""
    items = []
    for r in v.result.get("risks", []):
        if r.get("level") == "high" or (r.get("level") == "medium" and r.get("title") in ATTENTION_MEDIUM):
            items.append({"level": r["level"], "title": r["title"], "detail": r.get("detail")})
    if v.model_version and v.model_version != current_model:
        items.append({"level": "info", "title": "Valued with an older model",
                      "detail": f"This estimate used model {v.model_version}; the current one is {current_model}. "
                                "Value it again to get an up-to-date figure."})
    return sorted(items, key=lambda i: _SEVERITY.get(i["level"], 3))


def _market_move(txn, loc: Locality) -> dict:
    s = datastore.quarterly_index(txn, loc.id)
    q = float(s.iloc[-1] / s.iloc[-2] - 1) * 100 if len(s) >= 2 else None
    yoy = float(s.iloc[-1] / s.iloc[-5] - 1) * 100 if len(s) >= 5 else None
    return {"id": loc.id, "name": loc.name, "median_psf": round(float(s.iloc[-1])) if len(s) else None,
            "qoq_pct": round(q, 1) if q is not None else None, "yoy_pct": round(yoy, 1) if yoy is not None else None,
            "latest_quarter": str(s.index[-1]) if len(s) else None,
            "spark": [round(float(x)) for x in s.iloc[-12:]]}


@router.get("/dashboard")
def dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    vals = db.scalars(select(ValuationResult).where(ValuationResult.user_id == user.id)
                      .order_by(ValuationResult.created_at.desc())).all()
    month_start = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    used = sum(1 for v in vals if v.created_at.replace(tzinfo=v.created_at.tzinfo or timezone.utc) >= month_start)
    plan = active_plan(db, user)
    data = datastore.load(db)
    txn = data["txn"]
    current_model = valuation_engine.get_model(db)["version"]
    saved_ids = set(db.scalars(select(SavedProperty.valuation_id).where(SavedProperty.user_id == user.id)))

    properties, attention = [], []
    for v in vals[:50]:
        p = v.result.get("property", {})
        items = _attention(v, current_model)
        properties.append({**to_summary(v), "lat": p.get("latitude"), "lon": p.get("longitude"),
                           "locality_id": p.get("locality_id"), "saved": v.id in saved_ids,
                           "attention_count": len(items)})
        if items:
            attention.append({"valuation_id": v.id, "title": property_title(p), "items": items})

    localities = list(db.scalars(select(Locality).order_by(Locality.name)))
    mine = {p["locality_id"] for p in properties}
    moves = [_market_move(txn, l) | {"yours": l.id in mine} for l in localities]
    moves.sort(key=lambda m: (not m["yours"], m["name"]))
    return {
        "user": {"name": user.full_name, "plan": plan.name, "plan_code": plan.code},
        "usage": {"valuations_this_month": used, "quota": plan.limits.get("valuations_per_month")},
        "counts": {"valuations": len(vals), "needs_attention": len(attention),
                   "saved": len(saved_ids),
                   "reports": db.scalar(select(func.count(Report.id)).where(Report.user_id == user.id))},
        "properties": properties,
        "recent_valuations": properties[:6],
        "attention": attention[:8],
        "market_snapshot": moves, "data_as_of": datastore.AS_OF.isoformat(), "data_label": "synthetic_demo",
    }


# ---- Valuations --------------------------------------------------------------------------------
@router.post("/valuations")
def create(body: PropertyIn, request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_valuation_quota(db, user)
    v = create_valuation(db, user, body)
    audit(db, "valuation.create", user.id, {"valuation_id": v.id, "model": v.model_version}, request)
    return {"id": v.id, **v.result}


@router.get("/valuations")
def list_valuations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    vals = db.scalars(select(ValuationResult).where(ValuationResult.user_id == user.id)
                      .order_by(ValuationResult.created_at.desc()).limit(200))
    return [to_summary(v) for v in vals]


@router.get("/valuations/{vid}")
def get_valuation(vid: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    v = get_owned(db, user, vid)
    saved = db.scalar(select(SavedProperty.id).where(SavedProperty.user_id == user.id, SavedProperty.valuation_id == vid))
    loc_id = v.result.get("property", {}).get("locality_id")
    return {"id": v.id, "created_at": v.created_at.isoformat(), "saved": bool(saved), **v.result,
            "guidance_rates": _guidance(db, loc_id) if loc_id else []}


# ---- Forecasts ---------------------------------------------------------------------------------
@router.post("/forecasts")
def make_forecast(body: ForecastIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_feature(db, user, "forecast")
    start_value, vid = None, None
    if body.valuation_id:
        v = get_owned(db, user, body.valuation_id)
        locality_id, start_value, vid = v.result["locality"]["id"], v.estimated_value, v.id
    elif body.locality_id:
        locality_id = body.locality_id
    else:
        raise HTTPException(422, "Provide a valuation_id or a locality_id.")
    loc = db.get(Locality, locality_id)
    if not loc:
        raise HTTPException(404, "Locality not found.")
    assumptions = body.model_dump(exclude={"valuation_id", "locality_id"})
    fc = forecast.locality_forecast(datastore.load(db), loc.id, loc.profile or {}, start_value, assumptions)
    db.add(ForecastResult(user_id=user.id, locality_id=loc.id, valuation_id=vid, model_version=fc["model_version"],
                          base_value=start_value, scenarios=fc["scenarios"], assumptions=assumptions,
                          confidence_level=fc["confidence_level"]))
    db.commit()
    return {"locality": {"id": loc.id, "name": loc.name}, "valuation_id": vid, **fc}


# ---- Investment -----------------------------------------------------------------------------------
@router.get("/investment/defaults")
def investment_defaults(valuation_id: int | None = None, user: User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    if not valuation_id:
        # Blank calculator: an illustrative example the user is expected to edit (not market data).
        return investment.InvestmentInputs(property_price=7_500_000, carpet_area=1000, monthly_rent=20000,
                                           rent_if_not_buying=20000).model_dump()
    v = get_owned(db, user, valuation_id)
    r = v.result
    return investment.InvestmentInputs(
        property_price=r.get("asking_price") or r["estimated_value"], carpet_area=r["property"]["carpet_area"],
        monthly_rent=(r["rental"].get("monthly_rent") or 0), rent_if_not_buying=(r["rental"].get("monthly_rent") or 0),
        appreciation_pct=r["forecast"]["scenarios"]["base"]["cagr_pct"]).model_dump()


@router.post("/investment/calculate")
def calc(body: investment.InvestmentInputs, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_feature(db, user, "investment")
    return investment.calculate(body)


# ---- Comparison ------------------------------------------------------------------------------------
@router.post("/compare")
def compare(body: CompareIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_feature(db, user, "compare")
    vals = [get_owned(db, user, i) for i in dict.fromkeys(body.valuation_ids)]
    if len(vals) < 2:
        raise HTTPException(422, "Select at least two different properties.")
    rows = []
    for v in vals:
        r = v.result
        p = r["property"]
        rows.append({
            "valuation_id": v.id, "title": property_title(p), "locality": p["locality_name"],
            "property_type": p["property_type"], "bhk": p.get("bhk"), "carpet_area": p["carpet_area"],
            "asking_price": r.get("asking_price"), "estimated_value": r["estimated_value"],
            "min_value": r["min_value"], "max_value": r["max_value"], "price_per_sqft": r["price_per_sqft"],
            "asking_gap_pct": r.get("asking_gap_pct"), "monthly_rent": r["rental"].get("monthly_rent"),
            "gross_yield_pct": r["rental"].get("gross_yield_pct"),
            "value_5y_base": r["forecast"]["scenarios"]["base"]["values"]["5"],
            "cagr_base_pct": r["forecast"]["scenarios"]["base"]["cagr_pct"],
            "investment_score": r["investment_score"]["score"], "grade": r["investment_score"]["grade"],
            "confidence_level": r["confidence_level"], "confidence_score": r["confidence_score"],
            "risks": [x["title"] for x in r["risks"] if x["level"] in ("high", "medium")],
            "lat": p.get("latitude"), "lon": p.get("longitude"),
        })
    best = max(rows, key=lambda x: x["investment_score"])
    expl = explainer.answer(db, "Compare these properties and explain the key differences, which looks stronger "
                                "and why, and what to verify.", [], None, vals)
    result = {"rows": rows, "best_valuation_id": best["valuation_id"], "explanation": expl["answer"],
              "explanation_engine": expl["engine"], "data_label": "synthetic_demo"}
    db.add(PropertyComparison(user_id=user.id, valuation_ids=[v.id for v in vals], result=result))
    db.commit()
    return result


# ---- Localities ------------------------------------------------------------------------------------
def _loc_stats(data: dict, loc: Locality) -> dict:
    txn, lst, rent = data["txn"], data["listings"], data["rentals"]
    cutoff = pd.Timestamp(datastore.AS_OF) - pd.DateOffset(months=12)
    t = txn[(txn["locality_id"] == loc.id) & (txn["property_type"] == "Apartment")]
    t12 = t[t["date"] >= cutoff]
    l = lst[(lst["locality_id"] == loc.id) & (lst["property_type"] == "Apartment")]
    r12 = rent[(rent["locality_id"] == loc.id) & (rent["property_type"] == "Apartment") & (rent["date"] >= cutoff)]
    s = datastore.quarterly_index(txn, loc.id)
    med_t = float(t12["psf"].median()) if len(t12) else None
    med_l = float(l["psf"].median()) if len(l) else None
    rent_psf = float((r12["rent"] / r12["carpet_area"]).median()) if len(r12) else None
    fc = forecast.locality_forecast(data, loc.id, loc.profile or {})
    return {
        "id": loc.id, "name": loc.name, "slug": loc.slug, "city": loc.city, "lat": loc.latitude, "lon": loc.longitude,
        "description": loc.description, "profile": loc.profile,
        "verified_transactions": {"count": 0, "note": "No verified (registry) transaction data licensed yet."},
        "synthetic_transactions": {"median_psf_12m": round(med_t) if med_t else None, "count_12m": int(len(t12)),
                                   "p25_psf": round(float(t12["psf"].quantile(.25))) if len(t12) else None,
                                   "p75_psf": round(float(t12["psf"].quantile(.75))) if len(t12) else None},
        "advertised_listings": {"median_psf": round(med_l) if med_l else None, "active_count": int(len(l))},
        "listing_premium_pct": round((med_l / med_t - 1) * 100, 1) if med_t and med_l else None,
        "yoy_change_pct": round(float(s.iloc[-1] / s.iloc[-5] - 1) * 100, 1) if len(s) >= 5 else None,
        "rent_per_sqft_month": round(rent_psf, 1) if rent_psf else None,
        "implied_gross_yield_pct": round(rent_psf * 12 / med_t * 100, 2) if rent_psf and med_t else None,
        "base_cagr_pct": fc["scenarios"]["base"]["cagr_pct"], "volatility_pct": fc["annual_volatility_pct"],
        "supply_score": (loc.profile or {}).get("supply_score"), "data_label": "synthetic_demo",
    }


@router.get("/localities")
def localities(db: Session = Depends(get_db)):
    data = datastore.load(db)
    return [_loc_stats(data, l) for l in db.scalars(select(Locality).order_by(Locality.name))]


@router.get("/localities/{lid}")
def locality_detail(lid: int, db: Session = Depends(get_db)):
    loc = db.get(Locality, lid)
    if not loc:
        raise HTTPException(404, "Locality not found.")
    data = datastore.load(db)
    stats = _loc_stats(data, loc)
    txn, lst, rent = data["txn"], data["listings"], data["rentals"]
    s = datastore.quarterly_index(txn, lid)
    raw_counts = txn[(txn["locality_id"] == lid) & (txn["property_type"] == "Apartment")].groupby(
        txn["date"].dt.to_period("Q")).size()
    lq = lst[(lst["locality_id"] == lid) & (lst["property_type"] == "Apartment")].groupby(
        lst["date"].dt.to_period("Q"))["psf"].median()
    rq = rent[(rent["locality_id"] == lid) & (rent["property_type"] == "Apartment")]
    rq = (rq["rent"] / rq["carpet_area"]).groupby(rq["date"].dt.to_period("Q")).median()
    history = [{"quarter": str(q), "transaction_psf": round(float(v)), "sales": int(raw_counts.get(q, 0)),
                "listing_psf": round(float(lq[q])) if q in lq.index else None,
                "rent_psf": round(float(rq[q]), 1) if q in rq.index else None} for q, v in s.items()]
    cutoff = pd.Timestamp(datastore.AS_OF) - pd.DateOffset(months=24)
    t24 = txn[(txn["locality_id"] == lid) & (txn["date"] >= cutoff)]
    by_type = (t24.groupby("property_type")["psf"].agg(["median", "count"]).reset_index()
               .rename(columns={"median": "median_psf"}).to_dict("records"))
    apt = t24[t24["property_type"] == "Apartment"]
    by_bhk = (apt.groupby("bhk").agg(median_psf=("psf", "median"), median_price=("price", "median"),
                                     count=("psf", "size")).reset_index().to_dict("records"))
    fc = forecast.locality_forecast(data, lid, loc.profile or {})
    return {
        **stats, "history": history,
        "by_type": [{**r, "median_psf": round(r["median_psf"])} for r in by_type],
        "by_bhk": [{"bhk": int(r["bhk"]), "median_psf": round(r["median_psf"]), "median_price": round(r["median_price"], -3),
                    "count": int(r["count"])} for r in by_bhk],
        "infrastructure": [_infra_out(i) for i in db.scalars(
            select(Infrastructure).where(Infrastructure.locality_id == lid).order_by(Infrastructure.status != "placeholder"))],
        "city_infrastructure": _city_infra(db),
        "guidance_rates": _guidance(db, lid),
        "projects": [{"name": p.name, "developer": p.developer.name if p.developer else None, "launch_year": p.launch_year,
                      "units": p.total_units, "lat": p.latitude, "lon": p.longitude, "amenities": p.amenities,
                      "rera_id": p.rera_id, "is_synthetic": p.is_synthetic, "source_url": p.source_url}
                     for p in db.scalars(select(Project).where(Project.locality_id == lid))],
        "forecast": {k: fc[k] for k in ("scenarios", "path", "drivers", "confidence_level", "limitations", "backtest",
                                        "historical_cagr_pct", "annual_volatility_pct")},
    }


# ---- Official reference data (Stage 2) ----------------------------------------------------------------
def _infra_out(i: Infrastructure) -> dict:
    return {"name": i.name, "category": i.category, "status": i.status, "details": i.details,
            "distance_km": i.distance_km, "lat": i.latitude, "lon": i.longitude, "data_label": i.data_label,
            "source_url": i.source_url, "as_of": i.as_of.isoformat() if i.as_of else None,
            "official": i.status != "placeholder"}


def _city_infra(db: Session) -> list[dict]:
    return [_infra_out(i) for i in db.scalars(
        select(Infrastructure).where(Infrastructure.locality_id.is_(None)).order_by(Infrastructure.category, Infrastructure.id))]


def _guidance(db: Session, lid: int) -> list[dict]:
    """Jantri rates entered for this locality. Government guidance for stamp duty, NOT market value."""
    return [{"zone": g.zone, "rate_kind": g.rate_kind, "rate_per_sqm": g.rate_per_sqm,
             "rate_per_sqft": round(g.rate_per_sqm / 10.7639), "effective_from": g.effective_from.isoformat() if g.effective_from else None,
             "checked_on": g.checked_on.isoformat(), "source_url": g.source_url}
            for g in db.scalars(select(GuidanceRate).where(GuidanceRate.locality_id == lid)
                                .order_by(GuidanceRate.rate_kind, GuidanceRate.zone))]


@router.get("/official")
def official(db: Session = Depends(get_db)):
    """Official reference data and the status of each official source (public)."""
    series: dict[str, list] = {}
    for pt in db.scalars(select(PriceIndexPoint).order_by(PriceIndexPoint.series, PriceIndexPoint.period)):
        series.setdefault(f"{pt.series}|{pt.geography}", []).append(
            {"period": pt.period, "value": pt.value, "yoy_pct": pt.yoy_pct, "base": pt.base,
             "source_url": pt.source_url, "published_on": pt.published_on.isoformat() if pt.published_on else None})
    sources = [{"name": s.name, "url": s.url, "licence_status": s.licence_status, "notes": s.notes,
                "usable": s.licence_status in USABLE_LICENCES}
               for s in db.scalars(select(DataSource).where(DataSource.source_type == "government").order_by(DataSource.name))]
    return {
        "index_series": [{"series": k.split("|")[0], "geography": k.split("|")[1], "points": v} for k, v in series.items()],
        "city_infrastructure": _city_infra(db),
        "guidance_localities": sorted({g.locality_id for g in db.scalars(select(GuidanceRate))}),
        "sources": sources,
        "analytics_data": datastore.analytics_mode(),
    }


# ---- Assistant ---------------------------------------------------------------------------------------
@router.post("/assistant/chat")
def chat(body: ChatIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    v = get_owned(db, user, body.valuation_id) if body.valuation_id else None
    comp = [get_owned(db, user, i) for i in body.compare_valuation_ids]
    return explainer.answer(db, body.message, [m.model_dump() for m in body.history], v, comp)


# ---- Saved properties ----------------------------------------------------------------------------------
@router.get("/saved")
def saved(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = db.scalars(select(SavedProperty).where(SavedProperty.user_id == user.id)
                       .order_by(SavedProperty.created_at.desc()))
    return [{"id": s.id, "nickname": s.nickname, "notes": s.notes, "created_at": s.created_at.isoformat(),
             "valuation": to_summary(s.valuation)} for s in items]


@router.post("/saved")
def save(body: SaveIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_owned(db, user, body.valuation_id)
    if db.scalar(select(SavedProperty.id).where(SavedProperty.user_id == user.id,
                                                SavedProperty.valuation_id == body.valuation_id)):
        raise HTTPException(409, "Already saved.")
    s = SavedProperty(user_id=user.id, **body.model_dump())
    db.add(s)
    db.commit()
    return {"id": s.id}


@router.delete("/saved/{sid}")
def unsave(sid: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    s = db.get(SavedProperty, sid)
    if not s or s.user_id != user.id:
        raise HTTPException(404, "Not found.")
    db.delete(s)
    db.commit()
    return {"ok": True}


@router.delete("/saved/by-valuation/{vid}")
def unsave_by_valuation(vid: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    s = db.scalars(select(SavedProperty).where(SavedProperty.user_id == user.id, SavedProperty.valuation_id == vid)).first()
    if s:
        db.delete(s)
        db.commit()
    return {"ok": True}


# ---- Reports -------------------------------------------------------------------------------------------
@router.post("/reports")
def make_report(body: SaveIn, request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_feature(db, user, "reports")
    plan = active_plan(db, user)
    if plan.limits.get("report_credits"):
        sub = db.scalars(select(Subscription).where(Subscription.user_id == user.id, Subscription.status == "active")
                         .order_by(Subscription.started_at.desc())).first()
        since = sub.started_at if sub else datetime(2000, 1, 1, tzinfo=timezone.utc)
        n = db.scalar(select(func.count(Report.id)).where(Report.user_id == user.id, Report.created_at >= since))
        if n >= plan.limits["report_credits"]:
            raise HTTPException(402, "Your report credit is used. Buy another report or upgrade to Premium.")
    v = get_owned(db, user, body.valuation_id)
    out_dir = Path(settings.reports_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    path = out_dir / f"report_{v.id}_{datetime.now():%Y%m%d%H%M%S}.pdf"
    _build_pdf(db, v, path, user.full_name)
    rep = Report(user_id=user.id, valuation_id=v.id, title=f"Property report: {property_title(v.result['property'])}",
                 file_path=str(path))
    db.add(rep)
    db.commit()
    audit(db, "report.generate", user.id, {"report_id": rep.id}, request)
    return {"id": rep.id, "title": rep.title, "created_at": rep.created_at.isoformat()}


def _build_pdf(db: Session, v, path: Path, name: str) -> None:
    hist = datastore.quarterly_index(datastore.load(db)["txn"], v.result["locality"]["id"])
    pdf_report.build(path, v.id, v.result, [{"psf": float(x)} for x in hist.values], name)


@router.get("/reports")
def reports(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return [{"id": r.id, "title": r.title, "valuation_id": r.valuation_id, "created_at": r.created_at.isoformat()}
            for r in db.scalars(select(Report).where(Report.user_id == user.id).order_by(Report.created_at.desc()))]


@router.get("/reports/{rid}/download")
def download(rid: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    r = db.get(Report, rid)
    if not r or (r.user_id != user.id and user.role != "admin"):
        raise HTTPException(404, "Report not found.")
    if not Path(r.file_path).exists():
        # The PDF is rebuilt from the saved valuation when the file is gone (for example after a
        # cloud server restart, which clears local files). The figures come from the stored result.
        v = db.get(ValuationResult, r.valuation_id)
        if not v:
            raise HTTPException(410, "Report file no longer exists. Generate it again.")
        Path(r.file_path).parent.mkdir(parents=True, exist_ok=True)
        owner = db.get(User, r.user_id)
        _build_pdf(db, v, Path(r.file_path), owner.full_name if owner else "")
    return FileResponse(r.file_path, media_type="application/pdf", filename=f"PropIntel_Report_{r.valuation_id}.pdf")


# ---- Subscriptions (demo checkout: no payment taken) ---------------------------------------------------------
@router.post("/subscriptions")
def subscribe(body: SubscribeIn, request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    plan = db.scalars(select(Plan).where(Plan.code == body.plan_code, Plan.is_active)).first()
    if not plan:
        raise HTTPException(404, "Plan not found.")
    if plan.price_inr is None:
        raise HTTPException(400, "Enterprise pricing is custom. Please contact sales.")
    for s in db.scalars(select(Subscription).where(Subscription.user_id == user.id, Subscription.status == "active")):
        s.status = "cancelled"
    ends = None if plan.billing_period == "one_time" else datetime.now(timezone.utc) + timedelta(days=30)
    db.add(Subscription(user_id=user.id, plan_code=plan.code, price_inr=plan.price_inr,
                        payment_ref="DEMO-NO-PAYMENT", ends_at=ends))
    db.commit()
    audit(db, "subscription.activate", user.id, {"plan": plan.code, "payment": "demo"}, request)
    return {"ok": True, "plan": plan.code, "note": "Demo activation. No payment was taken."}


@router.get("/methodology")
def methodology(db: Session = Depends(get_db)):
    """Public model transparency: active model metrics (synthetic hold-out) and forecast backtests."""
    m = db.scalars(select(ModelVersion).where(ModelVersion.is_active, ModelVersion.engine == "valuation")).first()
    data = datastore.load(db)
    bts = []
    for l in db.scalars(select(Locality).order_by(Locality.name)):
        bt = forecast.backtest(data["txn"], l.id)
        if bt:
            bts.append({"locality": l.name, **bt})
    return {"model": None if not m else {"version": m.version, "algorithm": m.algorithm, "metrics": m.metrics,
                                          "training_rows": m.training_rows, "data_label": m.data_label,
                                          "trained_at": m.trained_at.isoformat()},
            "forecast_backtests": bts, "data_as_of": datastore.AS_OF.isoformat()}
