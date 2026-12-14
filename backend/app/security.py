"""
Security helpers: password hashing, login tokens, role and plan checks.

How login works (plain language):
1. On registration we store a *bcrypt hash* of the password, never the password.
   A hash is a one-way scramble: we can check a password against it but can't reverse it.
2. On login we check the password and issue a signed *JWT token*: a small piece of
   text that says "this is user 42, valid for 12 hours", signed with JWT_SECRET.
3. The browser sends that token on every request. We verify the signature, so it
   can't be forged without the secret.
"""
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import get_settings
from .database import get_db
from .models import AuditLog, Plan, Subscription, User, ValuationResult

settings = get_settings()
_bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode())
    except ValueError:
        return False


def create_token(user: User) -> str:
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=settings.jwt_expire_hours),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def _user_from_token(token: str, db: Session) -> User | None:
    try:
        data = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None
    user = db.get(User, int(data["sub"]))
    return user if user and user.is_active else None


def get_current_user(
    request: Request,
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User:
    user = _user_from_token(creds.credentials, db) if creds else None
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Please sign in again.")
    request.state.user_id = user.id  # used by the API-usage logger
    return user


def get_optional_user(
    request: Request,
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User | None:
    user = _user_from_token(creds.credentials, db) if creds else None
    if user:
        request.state.user_id = user.id
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Admin access required.")
    return user


# ---- Plans & feature gating ----------------------------------------------------
def active_plan(db: Session, user: User) -> Plan:
    """The user's current plan. Admins get every feature."""
    code = "enterprise" if user.role == "admin" else "free"
    sub = db.scalars(
        select(Subscription)
        .where(Subscription.user_id == user.id, Subscription.status == "active")
        .order_by(Subscription.started_at.desc())
    ).first()
    if sub and user.role != "admin":
        code = sub.plan_code
    plan = db.scalars(select(Plan).where(Plan.code == code)).first()
    return plan or db.scalars(select(Plan).where(Plan.code == "free")).one()


FEATURE_NAMES = {"forecast": "Price scenarios", "investment": "The investment calculator",
                 "compare": "Property comparison", "reports": "PDF reports"}


def require_feature(db: Session, user: User, feature: str) -> None:
    """Raise 402 (Payment Required) if the user's plan doesn't include a feature."""
    plan = active_plan(db, user)
    if not plan.limits.get(feature, False):
        name = FEATURE_NAMES.get(feature, feature)
        # List the plans that really include this feature, straight from the plan settings.
        plans = [p.name for p in db.scalars(select(Plan).where(Plan.is_active).order_by(Plan.sort_order))
                 if (p.limits or {}).get(feature)]
        where = ", ".join(plans[:-1]) + f" and {plans[-1]}" if len(plans) > 1 else (plans[0] if plans else "paid")
        raise HTTPException(
            status.HTTP_402_PAYMENT_REQUIRED,
            f"{name} {'are' if name.endswith('s') else 'is'} included in the {where} plans. Compare plans on the Pricing page.",
        )


def check_valuation_quota(db: Session, user: User) -> None:
    plan = active_plan(db, user)
    quota = plan.limits.get("valuations_per_month")
    if quota is None:  # unlimited
        return
    month_start = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    used = db.scalar(
        select(func.count(ValuationResult.id)).where(
            ValuationResult.user_id == user.id, ValuationResult.created_at >= month_start
        )
    )
    if used >= quota:
        raise HTTPException(
            status.HTTP_402_PAYMENT_REQUIRED,
            f"The {plan.name} plan includes {quota} valuations per month. Upgrade for unlimited valuations.",
        )


def audit(db: Session, action: str, user_id: int | None = None, detail: dict | None = None,
          request: Request | None = None) -> None:
    ip = request.client.host if request and request.client else None
    db.add(AuditLog(user_id=user_id, action=action, detail=detail, ip=ip))
    db.commit()
