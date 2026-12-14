"""Authentication, account, consent, data export & deletion (DPDP-style rights)."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..models import Report, SavedProperty, User, ValuationResult
from ..schemas import LoginIn, RegisterIn
from ..security import active_plan, audit, create_token, get_current_user, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])
CONSENT_VERSION = "v1-2026-12"


def user_out(db: Session, u: User) -> dict:
    plan = active_plan(db, u)
    return {"id": u.id, "email": u.email, "full_name": u.full_name, "role": u.role, "is_demo": u.is_demo,
            "plan": {"code": plan.code, "name": plan.name, "limits": plan.limits},
            "created_at": u.created_at.isoformat()}


@router.post("/register")
def register(body: RegisterIn, request: Request, db: Session = Depends(get_db)):
    if db.scalars(select(User).where(User.email == body.email.lower())).first():
        raise HTTPException(409, "An account with this email already exists.")
    u = User(email=body.email.lower(), password_hash=hash_password(body.password), full_name=body.full_name.strip(),
             consent_version=CONSENT_VERSION, consent_given_at=datetime.now(timezone.utc),
             marketing_opt_in=body.marketing_opt_in)
    db.add(u)
    db.commit()
    audit(db, "user.register", u.id, {"consent_version": CONSENT_VERSION}, request)
    return {"token": create_token(u), "user": user_out(db, u)}


@router.post("/login")
def login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    u = db.scalars(select(User).where(User.email == body.email.lower())).first()
    if not u or not verify_password(body.password, u.password_hash):
        audit(db, "user.login_failed", None, {"email": body.email.lower()}, request)
        raise HTTPException(401, "Incorrect email or password.")
    if not u.is_active:
        raise HTTPException(403, "This account has been deactivated.")
    u.last_login_at = datetime.now(timezone.utc)
    db.commit()
    audit(db, "user.login", u.id, None, request)
    return {"token": create_token(u), "user": user_out(db, u)}


@router.post("/demo-login")
def demo_login(request: Request, db: Session = Depends(get_db)):
    """Investor demo mode: one click signs in to the pre-loaded demo account (no password needed)."""
    u = db.scalars(select(User).where(User.email == "investor@propintel.demo")).first()
    if not u:
        raise HTTPException(404, "Demo account missing. Run `python -m app.seed`.")
    audit(db, "user.demo_login", u.id, None, request)
    return {"token": create_token(u), "user": user_out(db, u)}


@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return user_out(db, user)


@router.get("/me/export")
def export_my_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Right to access: everything we hold about the user, as JSON."""
    vals = db.scalars(select(ValuationResult).where(ValuationResult.user_id == user.id)).all()
    return {
        "account": {"email": user.email, "full_name": user.full_name, "role": user.role,
                    "created_at": user.created_at.isoformat(), "consent_version": user.consent_version,
                    "consent_given_at": user.consent_given_at.isoformat() if user.consent_given_at else None,
                    "marketing_opt_in": user.marketing_opt_in},
        "valuations": [{"id": v.id, "created_at": v.created_at.isoformat(), "inputs": v.result.get("property"),
                        "estimated_value": v.estimated_value} for v in vals],
        "saved": [{"valuation_id": s.valuation_id, "nickname": s.nickname, "notes": s.notes}
                  for s in db.scalars(select(SavedProperty).where(SavedProperty.user_id == user.id))],
        "reports": [{"id": r.id, "title": r.title, "created_at": r.created_at.isoformat()}
                    for r in db.scalars(select(Report).where(Report.user_id == user.id))],
    }


@router.delete("/me")
def delete_me(request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Right to erasure: deletes the account and all personal data (valuations, saved items, reports)."""
    if user.is_demo:
        raise HTTPException(400, "Demo accounts can't be deleted.")
    uid = user.id
    for r in db.scalars(select(Report).where(Report.user_id == uid)):
        try:
            from pathlib import Path
            Path(r.file_path).unlink(missing_ok=True)
        except OSError:
            pass
    # Properties the user entered may include their address, so remove them too (cascades to valuations).
    from sqlalchemy import delete as sql_delete
    from ..models import Property
    db.execute(sql_delete(Property).where(Property.created_by == uid))
    db.delete(user)  # cascades to valuations, saved properties, reports, subscriptions
    db.commit()
    audit(db, "user.deleted_self", uid, {"note": "account and personal data erased"}, request)
    return {"ok": True}
