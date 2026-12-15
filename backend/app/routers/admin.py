"""Admin API. Every endpoint requires role=admin (checked server-side)."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import PlainTextResponse
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..engines import datastore, forecast, valuation
from ..models import (
    PRICE_TYPES_BY_SOURCE, USABLE_LICENCES, ApiUsage, AuditLog, DataSource, GuidanceRate, ImportJob, Infrastructure,
    Listing, Locality, ModelVersion, Plan, PriceIndexPoint, Property, RentalRecord, Report, Subscription,
    Transaction, User, ValuationResult,
)
from ..schemas import DataSourceIn, PlanPatch, UserPatch
from ..security import audit, require_admin
from ..services import importer

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(require_admin)])


def _count(db, col, *where):
    return db.scalar(select(func.count(col)).where(*where)) if where else db.scalar(select(func.count(col)))


@router.get("/overview")
def overview(db: Session = Depends(get_db)):
    since = datetime.now(timezone.utc) - timedelta(days=7)
    price_types = {pt: n for pt, n in db.execute(select(Transaction.price_type, func.count()).group_by(Transaction.price_type))}
    verif = {vs: n for vs, n in db.execute(select(Property.verification_status, func.count()).group_by(Property.verification_status))}
    days = []
    for i in range(13, -1, -1):
        d0 = (datetime.now(timezone.utc) - timedelta(days=i)).replace(hour=0, minute=0, second=0, microsecond=0)
        d1 = d0 + timedelta(days=1)
        days.append({"date": d0.date().isoformat(),
                     "valuations": _count(db, ValuationResult.id, ValuationResult.created_at >= d0, ValuationResult.created_at < d1),
                     "api_calls": _count(db, ApiUsage.id, ApiUsage.created_at >= d0, ApiUsage.created_at < d1)})
    return {
        "users": _count(db, User.id), "active_users": _count(db, User.id, User.is_active),
        "properties": _count(db, Property.id), "transactions": _count(db, Transaction.id),
        "listings": _count(db, Listing.id), "rentals": _count(db, RentalRecord.id),
        "valuations": _count(db, ValuationResult.id), "valuations_7d": _count(db, ValuationResult.id, ValuationResult.created_at >= since),
        "reports": _count(db, Report.id), "localities": _count(db, Locality.id),
        "active_subscriptions": _count(db, Subscription.id, Subscription.status == "active"),
        "failed_imports": _count(db, ImportJob.id, ImportJob.status == "failed"),
        "api_calls_7d": _count(db, ApiUsage.id, ApiUsage.created_at >= since),
        "price_types": price_types, "verification": verif, "daily": days,
        "listing_price_types": {pt: n for pt, n in db.execute(
            select(Listing.price_type, func.count()).group_by(Listing.price_type))},
        "official": {"index_points": _count(db, PriceIndexPoint.id), "guidance_rates": _count(db, GuidanceRate.id),
                     "infrastructure_facts": _count(db, Infrastructure.id, Infrastructure.status != "placeholder"),
                     "infrastructure_placeholders": _count(db, Infrastructure.id, Infrastructure.status == "placeholder")},
        "analytics_data": datastore.analytics_mode(),
    }


# ---- Users --------------------------------------------------------------------------------------
@router.get("/users")
def users(db: Session = Depends(get_db)):
    out = []
    for u in db.scalars(select(User).order_by(User.created_at.desc())):
        sub = next((s for s in sorted(u.subscriptions, key=lambda s: s.started_at, reverse=True) if s.status == "active"), None)
        out.append({"id": u.id, "email": u.email, "full_name": u.full_name, "role": u.role, "is_active": u.is_active,
                    "is_demo": u.is_demo, "plan": sub.plan_code if sub else ("enterprise" if u.role == "admin" else "free"),
                    "created_at": u.created_at.isoformat(),
                    "last_login_at": u.last_login_at.isoformat() if u.last_login_at else None,
                    "consent_version": u.consent_version,
                    "valuations": _count(db, ValuationResult.id, ValuationResult.user_id == u.id)})
    return out


@router.patch("/users/{uid}")
def patch_user(uid: int, body: UserPatch, request: Request, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    u = db.get(User, uid)
    if not u:
        raise HTTPException(404, "User not found.")
    if u.id == admin.id and (body.role not in (None, "admin") or body.is_active is False):
        raise HTTPException(400, "You can't demote or deactivate your own admin account.")
    changes = body.model_dump(exclude_none=True)
    for k, v in changes.items():
        setattr(u, k, v)
    db.commit()
    audit(db, "admin.user_update", admin.id, {"target": uid, **changes}, request)
    return {"ok": True}


# ---- Subscriptions & plans ------------------------------------------------------------------------
@router.get("/subscriptions")
def subscriptions(db: Session = Depends(get_db)):
    rows = db.execute(select(Subscription, User.email).join(User).order_by(Subscription.started_at.desc())).all()
    return [{"id": s.id, "email": e, "plan": s.plan_code, "status": s.status, "price_inr": s.price_inr,
             "payment_ref": s.payment_ref, "started_at": s.started_at.isoformat(),
             "ends_at": s.ends_at.isoformat() if s.ends_at else None} for s, e in rows]


@router.get("/plans")
def plans(db: Session = Depends(get_db)):
    return [{"id": p.id, "code": p.code, "name": p.name, "audience": p.audience, "price_inr": p.price_inr,
             "billing_period": p.billing_period, "is_active": p.is_active, "limits": p.limits}
            for p in db.scalars(select(Plan).order_by(Plan.sort_order))]


@router.patch("/plans/{pid}")
def patch_plan(pid: int, body: PlanPatch, request: Request, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    p = db.get(Plan, pid)
    if not p:
        raise HTTPException(404, "Plan not found.")
    if p.code == "enterprise" and body.price_inr is not None:
        raise HTTPException(400, "Enterprise pricing is custom.")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(p, k, v)
    db.commit()
    audit(db, "admin.plan_update", admin.id, {"plan": p.code, **body.model_dump(exclude_none=True)}, request)
    return {"ok": True}


# ---- Data sources & imports ----------------------------------------------------------------------------
@router.get("/data-sources")
def data_sources(db: Session = Depends(get_db)):
    counts = {sid: n for sid, n in db.execute(select(Property.source_id, func.count()).group_by(Property.source_id))}
    return [{"id": s.id, "name": s.name, "source_type": s.source_type, "url": s.url,
             "collection_date": s.collection_date.isoformat() if s.collection_date else None,
             "licence_status": s.licence_status, "verification_status": s.verification_status,
             "freshness_days": s.freshness_days, "quality_score": s.quality_score, "is_active": s.is_active,
             "notes": s.notes, "record_count": counts.get(s.id, 0)}
            for s in db.scalars(select(DataSource).order_by(DataSource.id))]


@router.post("/data-sources")
def add_source(body: DataSourceIn, request: Request, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    if db.scalars(select(DataSource).where(DataSource.name == body.name)).first():
        raise HTTPException(409, "A source with this name exists.")
    s = DataSource(**body.model_dump())
    db.add(s)
    db.commit()
    audit(db, "admin.source_create", admin.id, {"source": body.name}, request)
    return {"id": s.id}


@router.put("/data-sources/{sid}")
def update_source(sid: int, body: DataSourceIn, request: Request, admin: User = Depends(require_admin),
                  db: Session = Depends(get_db)):
    s = db.get(DataSource, sid)
    if not s:
        raise HTTPException(404, "Source not found.")
    for k, v in body.model_dump().items():
        setattr(s, k, v)
    db.commit()
    audit(db, "admin.source_update", admin.id, {"source": s.name}, request)
    return {"ok": True}


@router.get("/imports")
def imports(db: Session = Depends(get_db)):
    return [{"id": j.id, "kind": j.kind, "filename": j.filename, "source_id": j.source_id, "status": j.status,
             "rows_total": j.rows_total, "rows_imported": j.rows_imported, "rows_duplicate": j.rows_duplicate,
             "rows_invalid": j.rows_invalid, "errors": j.errors, "created_at": j.created_at.isoformat()}
            for j in db.scalars(select(ImportJob).order_by(ImportJob.created_at.desc()).limit(100))]


@router.get("/imports/template", response_class=PlainTextResponse)
def import_template(kind: str = "prices"):
    if kind not in importer.TEMPLATES:
        raise HTTPException(404, "Unknown import kind.")
    return importer.TEMPLATES[kind]


@router.get("/imports/rules")
def import_rules():
    """What each kind of file needs, so the admin screen can explain it."""
    return {"kinds": {k: {"required": importer.REQUIRED[k], "source_types": importer.SOURCE_TYPES_FOR_KIND[k]}
                      for k in importer.KINDS},
            "usable_licences": USABLE_LICENCES, "price_types_by_source": PRICE_TYPES_BY_SOURCE}


@router.post("/imports")
async def upload(request: Request, file: UploadFile = File(...), source_id: int = Form(...),
                 kind: str = Form("prices"), preview: bool = Form(False), loading_pct: float | None = Form(None),
                 admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    source = db.get(DataSource, source_id)
    if not source:
        raise HTTPException(404, "Choose a registered data source first.")
    if kind not in importer.KINDS:
        raise HTTPException(400, f"Kind must be one of: {', '.join(importer.KINDS)}.")
    if not file.filename or not file.filename.lower().endswith((".csv", ".xlsx", ".xls")):
        raise HTTPException(400, "Upload a .csv or .xlsx file.")
    if loading_pct is not None and not (0 <= loading_pct <= 100):
        raise HTTPException(400, "Loading % must be between 0 and 100.")
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(413, "File too large (max 10 MB).")
    result = importer.run_import(db, file.filename, content, source, admin.id, kind=kind, dry_run=preview,
                                 loading_pct=loading_pct)
    if not preview:
        audit(db, "admin.import", admin.id, {"job": result["id"], "kind": kind, "status": result["status"],
                                             "imported": result["rows_imported"]}, request)
    return result


@router.post("/imports/{jid}/undo")
def undo(jid: int, request: Request, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    job = db.get(ImportJob, jid)
    if not job:
        raise HTTPException(404, "Import not found.")
    try:
        removed = importer.undo_import(db, job)
    except ValueError as e:
        raise HTTPException(400, str(e))
    audit(db, "admin.import_undo", admin.id, {"job": jid, "rows_removed": removed}, request)
    return {"id": jid, "status": "undone", "rows_removed": removed}


# ---- Models -----------------------------------------------------------------------------------------------
@router.get("/models")
def models(db: Session = Depends(get_db)):
    data = datastore.load(db)
    backtests = []
    for l in db.scalars(select(Locality).order_by(Locality.name)):
        bt = forecast.backtest(data["txn"], l.id)
        if bt:
            backtests.append({"locality": l.name, **bt})
    return {
        "versions": [{"id": m.id, "version": m.version, "engine": m.engine, "algorithm": m.algorithm, "metrics": m.metrics,
                      "training_rows": m.training_rows, "data_label": m.data_label, "is_active": m.is_active,
                      "trained_at": m.trained_at.isoformat()}
                     for m in db.scalars(select(ModelVersion).order_by(ModelVersion.trained_at.desc()))],
        "forecast_backtests": backtests,
    }


@router.post("/models/retrain")
def retrain(request: Request, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    b = valuation.train(db)
    audit(db, "admin.model_retrain", admin.id, {"version": b["version"]}, request)
    return {"version": b["version"], "metrics": b["metrics"]}


@router.get("/predictions")
def predictions(db: Session = Depends(get_db)):
    rows = db.execute(select(ValuationResult, User.email).outerjoin(User, ValuationResult.user_id == User.id)
                      .order_by(ValuationResult.created_at.desc()).limit(100)).all()
    return [{"id": v.id, "user": e, "created_at": v.created_at.isoformat(), "model_version": v.model_version,
             "locality": v.result.get("property", {}).get("locality_name"),
             "property_type": v.result.get("property", {}).get("property_type"),
             "estimated_value": v.estimated_value, "confidence_level": v.confidence_level,
             "asking_gap_pct": v.asking_gap_pct} for v, e in rows]


# ---- Usage & logs ---------------------------------------------------------------------------------------
@router.get("/api-usage")
def api_usage(db: Session = Depends(get_db)):
    since = datetime.now(timezone.utc) - timedelta(days=7)
    rows = db.execute(select(ApiUsage.path, func.count(), func.avg(ApiUsage.duration_ms),
                             func.sum(case((ApiUsage.status_code >= 400, 1), else_=0)))
                      .where(ApiUsage.created_at >= since).group_by(ApiUsage.path)
                      .order_by(func.count().desc()).limit(30)).all()
    return [{"path": p, "calls": n, "avg_ms": round(float(a or 0), 1), "errors": int(err or 0)} for p, n, a, err in rows]


@router.get("/audit-logs")
def audit_logs(db: Session = Depends(get_db)):
    return [{"id": a.id, "user_id": a.user_id, "action": a.action, "detail": a.detail, "ip": a.ip,
             "created_at": a.created_at.isoformat()}
            for a in db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(200))]
