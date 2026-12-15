"""
Database tables (the "data model").

Each class below is one table. Reading guide:
- `Mapped[int]` declares a column and its Python type.
- `ForeignKey("localities.id")` links one table to another (a relationship).
- `index=True` makes look-ups on that column fast.

INTEGRITY RULE: every price observation carries a `price_type` from PRICE_TYPES,
and synthetic rows are flagged. We never overwrite price history. A new
observation is always a new row with its own date.
"""
from __future__ import annotations

import uuid
from datetime import date, datetime, timezone

from sqlalchemy import (
    JSON, Boolean, CheckConstraint, Date, DateTime, Double, ForeignKey, Index,
    Integer, String, Text, UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base

# ---- Controlled vocabularies -------------------------------------------------
PRICE_TYPES = (
    "verified_transaction",   # registered sale deed / licensed registry data
    "advertised_listing",     # asking price seen in a listing
    "government_guidance",    # Jantri / ready-reckoner rate
    "developer_quote",        # price quoted by builder
    "user_submitted",         # entered by a platform user
    "reported_transaction",   # actual sale price reported by a partner (broker / valuer), NOT registry-verified
    "synthetic_demo",         # generated for demonstration only, NOT real
)
PROPERTY_TYPES = ("Apartment", "Villa", "Independent House", "Plot", "Commercial")
FURNISHING = ("Unfurnished", "Semi-Furnished", "Fully-Furnished")
CONDITIONS = ("Needs Renovation", "Average", "Good", "Excellent")
VERIFICATION = ("unverified", "partially_verified", "verified", "synthetic")
ROLES = ("user", "professional", "admin")
LICENCE_STATUS = ("public_domain", "licensed", "permission_granted", "pending", "not_permitted", "internal")
# Licences that allow data to be imported and used.
USABLE_LICENCES = ("public_domain", "licensed", "permission_granted", "internal")
SOURCE_TYPES = ("government", "licensed_provider", "partner", "user", "synthetic")
# Which price types each kind of source may supply. Stops, e.g., a listings feed being labelled "verified sale".
PRICE_TYPES_BY_SOURCE = {
    "government": ("verified_transaction", "government_guidance"),
    "licensed_provider": ("verified_transaction", "advertised_listing", "developer_quote", "reported_transaction"),
    "partner": ("reported_transaction", "advertised_listing", "developer_quote"),
    "user": ("user_submitted",),
    "synthetic": ("synthetic_demo",),
}
INDEX_SERIES = ("RBI_HPI", "NHB_RESIDEX")
INFRA_STATUS = ("operational", "under_construction", "approved", "proposed", "placeholder")

_price_type_check = "price_type IN ('" + "','".join(PRICE_TYPES) + "')"


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _pid() -> str:
    return "PI-" + uuid.uuid4().hex[:10].upper()


# ---- 1. users -----------------------------------------------------------------
class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    full_name: Mapped[str] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(String(20), default="user")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    # DPDP consent record: what the user agreed to and when
    consent_version: Mapped[str | None] = mapped_column(String(20))
    consent_given_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    marketing_opt_in: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    __table_args__ = (CheckConstraint("role IN ('user','professional','admin')", name="ck_user_role"),)

    subscriptions: Mapped[list["Subscription"]] = relationship(back_populates="user", cascade="all, delete-orphan")


# ---- 10. data_sources (defined early: everything references it) ---------------
class DataSource(Base):
    __tablename__ = "data_sources"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200), unique=True)
    source_type: Mapped[str] = mapped_column(String(50))   # government / licensed_provider / partner / user / synthetic
    url: Mapped[str | None] = mapped_column(String(500))
    collection_date: Mapped[date | None] = mapped_column(Date)
    licence_status: Mapped[str] = mapped_column(String(30), default="pending")
    verification_status: Mapped[str] = mapped_column(String(30), default="unverified")
    freshness_days: Mapped[int | None] = mapped_column(Integer)      # how often it is refreshed
    quality_score: Mapped[float | None] = mapped_column(Double)       # 0-100, internal assessment
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# ---- 5. developers --------------------------------------------------------------
class Developer(Base):
    __tablename__ = "developers"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200), unique=True)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=False)
    source_id: Mapped[int | None] = mapped_column(ForeignKey("data_sources.id"))


# ---- 3. localities --------------------------------------------------------------
class Locality(Base):
    __tablename__ = "localities"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    city: Mapped[str] = mapped_column(String(80), index=True)
    state: Mapped[str] = mapped_column(String(80), default="Gujarat")
    latitude: Mapped[float | None] = mapped_column(Double)
    longitude: Mapped[float | None] = mapped_column(Double)
    description: Mapped[str | None] = mapped_column(Text)
    profile: Mapped[dict | None] = mapped_column(JSON)   # synthetic indicator scores (connectivity, social infra…)
    aliases: Mapped[list | None] = mapped_column(JSON)   # other spellings accepted by the import tool
    data_label: Mapped[str] = mapped_column(String(30), default="synthetic_demo")
    source_id: Mapped[int | None] = mapped_column(ForeignKey("data_sources.id"))
    __table_args__ = (UniqueConstraint("name", "city", name="uq_locality_city"),)


# ---- 4. projects ----------------------------------------------------------------
class Project(Base):
    __tablename__ = "projects"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200), index=True)
    locality_id: Mapped[int] = mapped_column(ForeignKey("localities.id"), index=True)
    developer_id: Mapped[int | None] = mapped_column(ForeignKey("developers.id"))
    rera_id: Mapped[str | None] = mapped_column(String(80))
    launch_year: Mapped[int | None] = mapped_column(Integer)
    total_units: Mapped[int | None] = mapped_column(Integer)
    amenities: Mapped[list | None] = mapped_column(JSON)
    latitude: Mapped[float | None] = mapped_column(Double)
    longitude: Mapped[float | None] = mapped_column(Double)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=False)
    source_id: Mapped[int | None] = mapped_column(ForeignKey("data_sources.id"))
    source_url: Mapped[str | None] = mapped_column(String(500))   # page where the fact can be checked
    import_job_id: Mapped[int | None] = mapped_column(ForeignKey("import_jobs.id", ondelete="SET NULL"), index=True)

    locality: Mapped[Locality] = relationship()
    developer: Mapped[Developer | None] = relationship()


# ---- 2. properties --------------------------------------------------------------
class Property(Base):
    __tablename__ = "properties"
    id: Mapped[str] = mapped_column(String(20), primary_key=True, default=_pid)  # unique property ID
    property_type: Mapped[str] = mapped_column(String(30), index=True)
    city: Mapped[str] = mapped_column(String(80), default="Ahmedabad")
    locality_id: Mapped[int] = mapped_column(ForeignKey("localities.id"), index=True)
    project_id: Mapped[int | None] = mapped_column(ForeignKey("projects.id"))
    address: Mapped[str | None] = mapped_column(String(300))
    latitude: Mapped[float | None] = mapped_column(Double)
    longitude: Mapped[float | None] = mapped_column(Double)
    bhk: Mapped[int | None] = mapped_column(Integer)
    carpet_area: Mapped[float] = mapped_column(Double)          # sq ft (RERA basis)
    built_up_area: Mapped[float | None] = mapped_column(Double)
    super_built_up_area: Mapped[float | None] = mapped_column(Double)
    building_age: Mapped[int | None] = mapped_column(Integer)  # years
    floor: Mapped[int | None] = mapped_column(Integer)
    total_floors: Mapped[int | None] = mapped_column(Integer)
    furnishing: Mapped[str | None] = mapped_column(String(30))
    parking: Mapped[int | None] = mapped_column(Integer)       # number of covered spots
    condition: Mapped[str | None] = mapped_column(String(30))
    amenities: Mapped[list | None] = mapped_column(JSON)
    source_id: Mapped[int | None] = mapped_column(ForeignKey("data_sources.id"))
    collected_at: Mapped[date | None] = mapped_column(Date)
    verification_status: Mapped[str] = mapped_column(String(30), default="unverified")
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=False)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    import_job_id: Mapped[int | None] = mapped_column(ForeignKey("import_jobs.id", ondelete="SET NULL"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    __table_args__ = (
        CheckConstraint("carpet_area > 0", name="ck_prop_area_pos"),
        Index("ix_prop_loc_type_bhk", "locality_id", "property_type", "bhk"),
    )

    locality: Mapped[Locality] = relationship()
    project: Mapped[Project | None] = relationship()


# ---- 6. transactions (price history, append-only) -------------------------------
class Transaction(Base):
    __tablename__ = "transactions"
    id: Mapped[int] = mapped_column(primary_key=True)
    property_id: Mapped[str] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    locality_id: Mapped[int] = mapped_column(ForeignKey("localities.id"))
    price: Mapped[float] = mapped_column(Double)                # INR
    price_per_sqft: Mapped[float] = mapped_column(Double)       # INR per carpet sq ft
    price_type: Mapped[str] = mapped_column(String(30))
    transaction_date: Mapped[date] = mapped_column(Date)
    source_id: Mapped[int | None] = mapped_column(ForeignKey("data_sources.id"))
    verification_status: Mapped[str] = mapped_column(String(30), default="unverified")
    dedupe_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    __table_args__ = (
        CheckConstraint(_price_type_check, name="ck_txn_price_type"),
        CheckConstraint("price > 0", name="ck_txn_price_pos"),
        Index("ix_txn_loc_date", "locality_id", "transaction_date"),
    )
    property: Mapped[Property] = relationship()


# ---- 7. listings -----------------------------------------------------------------
class Listing(Base):
    __tablename__ = "listings"
    id: Mapped[int] = mapped_column(primary_key=True)
    property_id: Mapped[str] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    locality_id: Mapped[int] = mapped_column(ForeignKey("localities.id"))
    asking_price: Mapped[float] = mapped_column(Double)
    price_per_sqft: Mapped[float] = mapped_column(Double)
    price_type: Mapped[str] = mapped_column(String(30))
    listed_date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(20), default="active")
    source_id: Mapped[int | None] = mapped_column(ForeignKey("data_sources.id"))
    dedupe_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    __table_args__ = (
        CheckConstraint(_price_type_check, name="ck_lst_price_type"),
        Index("ix_lst_loc_date", "locality_id", "listed_date"),
    )


# ---- 8. rental_records -------------------------------------------------------------
class RentalRecord(Base):
    __tablename__ = "rental_records"
    id: Mapped[int] = mapped_column(primary_key=True)
    property_id: Mapped[str | None] = mapped_column(ForeignKey("properties.id", ondelete="SET NULL"))
    locality_id: Mapped[int] = mapped_column(ForeignKey("localities.id"))
    property_type: Mapped[str] = mapped_column(String(30), default="Apartment")
    bhk: Mapped[int | None] = mapped_column(Integer)
    carpet_area: Mapped[float] = mapped_column(Double)
    furnishing: Mapped[str | None] = mapped_column(String(30))
    monthly_rent: Mapped[float] = mapped_column(Double)
    price_type: Mapped[str] = mapped_column(String(30))
    observed_date: Mapped[date] = mapped_column(Date)
    source_id: Mapped[int | None] = mapped_column(ForeignKey("data_sources.id"))
    __table_args__ = (
        CheckConstraint(_price_type_check, name="ck_rent_price_type"),
        Index("ix_rent_loc_date", "locality_id", "observed_date"),
    )


# ---- 9. infrastructure ---------------------------------------------------------------
class Infrastructure(Base):
    __tablename__ = "infrastructure"
    id: Mapped[int] = mapped_column(primary_key=True)
    locality_id: Mapped[int | None] = mapped_column(ForeignKey("localities.id"), index=True)  # empty = city-wide
    name: Mapped[str] = mapped_column(String(200))
    category: Mapped[str] = mapped_column(String(40))    # metro / highway / school / hospital / employment / retail
    status: Mapped[str] = mapped_column(String(30))      # see INFRA_STATUS
    details: Mapped[str | None] = mapped_column(Text)
    source_url: Mapped[str | None] = mapped_column(String(500))
    as_of: Mapped[date | None] = mapped_column(Date)     # when the fact was checked
    import_job_id: Mapped[int | None] = mapped_column(ForeignKey("import_jobs.id", ondelete="SET NULL"), index=True)
    distance_km: Mapped[float | None] = mapped_column(Double)
    latitude: Mapped[float | None] = mapped_column(Double)
    longitude: Mapped[float | None] = mapped_column(Double)
    data_label: Mapped[str] = mapped_column(String(30), default="synthetic_demo")
    source_id: Mapped[int | None] = mapped_column(ForeignKey("data_sources.id"))


# ---- 11. valuation_results ----------------------------------------------------------
class ValuationResult(Base):
    __tablename__ = "valuation_results"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    property_id: Mapped[str] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"))
    model_version: Mapped[str] = mapped_column(String(40))
    estimated_value: Mapped[float] = mapped_column(Double)
    min_value: Mapped[float] = mapped_column(Double)
    max_value: Mapped[float] = mapped_column(Double)
    price_per_sqft: Mapped[float] = mapped_column(Double)
    asking_price: Mapped[float | None] = mapped_column(Double)
    asking_gap_pct: Mapped[float | None] = mapped_column(Double)   # + = asking above estimate
    confidence_level: Mapped[str] = mapped_column(String(20))
    confidence_score: Mapped[float] = mapped_column(Double)
    result: Mapped[dict] = mapped_column(JSON)                    # full engine output (comps, factors, rent, score)
    data_label: Mapped[str] = mapped_column(String(30), default="synthetic_demo")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, index=True)
    property: Mapped[Property] = relationship()


# ---- 12. forecast_results -------------------------------------------------------------
class ForecastResult(Base):
    __tablename__ = "forecast_results"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    locality_id: Mapped[int] = mapped_column(ForeignKey("localities.id"))
    valuation_id: Mapped[int | None] = mapped_column(ForeignKey("valuation_results.id", ondelete="CASCADE"))
    model_version: Mapped[str] = mapped_column(String(40))
    base_value: Mapped[float | None] = mapped_column(Double)
    scenarios: Mapped[dict] = mapped_column(JSON)       # {conservative:{1:..,3:..,5:..}, base:..., optimistic:...}
    assumptions: Mapped[dict] = mapped_column(JSON)
    confidence_level: Mapped[str] = mapped_column(String(20))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# ---- 13. property_comparisons -----------------------------------------------------------
class PropertyComparison(Base):
    __tablename__ = "property_comparisons"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    valuation_ids: Mapped[list] = mapped_column(JSON)
    result: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# ---- 14. saved_properties -----------------------------------------------------------------
class SavedProperty(Base):
    __tablename__ = "saved_properties"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    valuation_id: Mapped[int] = mapped_column(ForeignKey("valuation_results.id", ondelete="CASCADE"))
    nickname: Mapped[str | None] = mapped_column(String(120))
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    __table_args__ = (UniqueConstraint("user_id", "valuation_id", name="uq_saved"),)
    valuation: Mapped[ValuationResult] = relationship()


# ---- 15. reports ---------------------------------------------------------------------------
class Report(Base):
    __tablename__ = "reports"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    valuation_id: Mapped[int] = mapped_column(ForeignKey("valuation_results.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(200))
    file_path: Mapped[str] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# ---- 16. subscriptions + plans ----------------------------------------------------------------
class Plan(Base):
    """Configurable plan catalogue. Edit prices here (or in the admin panel), not in code."""
    __tablename__ = "plans"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(30), unique=True)   # free / report / premium / professional / enterprise
    name: Mapped[str] = mapped_column(String(60))
    audience: Mapped[str] = mapped_column(String(10))            # B2C / B2B
    price_inr: Mapped[int | None] = mapped_column(Integer)       # None = custom pricing
    billing_period: Mapped[str] = mapped_column(String(20))      # month / one_time / custom
    features: Mapped[list] = mapped_column(JSON)
    limits: Mapped[dict] = mapped_column(JSON)                   # e.g. {"valuations_per_month": 3, "forecast": false}
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class Subscription(Base):
    __tablename__ = "subscriptions"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    plan_code: Mapped[str] = mapped_column(String(30))
    status: Mapped[str] = mapped_column(String(20), default="active")   # active / cancelled / expired
    price_inr: Mapped[int | None] = mapped_column(Integer)
    payment_ref: Mapped[str | None] = mapped_column(String(100))         # "DEMO-NO-PAYMENT" in prototype
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    user: Mapped[User] = relationship(back_populates="subscriptions")


# ---- Operational tables (admin, ML ops, compliance) ----------------------------------------------
class ModelVersion(Base):
    __tablename__ = "model_versions"
    id: Mapped[int] = mapped_column(primary_key=True)
    version: Mapped[str] = mapped_column(String(40), unique=True)
    engine: Mapped[str] = mapped_column(String(30))       # valuation / forecast
    algorithm: Mapped[str] = mapped_column(String(80))
    metrics: Mapped[dict] = mapped_column(JSON)
    training_rows: Mapped[int] = mapped_column(Integer, default=0)
    data_label: Mapped[str] = mapped_column(String(30), default="synthetic_demo")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    trained_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class ImportJob(Base):
    __tablename__ = "import_jobs"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    filename: Mapped[str] = mapped_column(String(255))
    source_id: Mapped[int | None] = mapped_column(ForeignKey("data_sources.id"))
    kind: Mapped[str] = mapped_column(String(20), default="prices")   # prices / index / guidance / infrastructure / project
    status: Mapped[str] = mapped_column(String(20))       # completed / partial / failed / undone
    rows_total: Mapped[int] = mapped_column(Integer, default=0)
    rows_imported: Mapped[int] = mapped_column(Integer, default=0)
    rows_duplicate: Mapped[int] = mapped_column(Integer, default=0)
    rows_invalid: Mapped[int] = mapped_column(Integer, default=0)
    errors: Mapped[list | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(Integer, index=True)   # kept even if user deleted (no FK)
    action: Mapped[str] = mapped_column(String(60), index=True)
    detail: Mapped[dict | None] = mapped_column(JSON)
    ip: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, index=True)


class ApiUsage(Base):
    __tablename__ = "api_usage"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(Integer, index=True)
    method: Mapped[str] = mapped_column(String(10))
    path: Mapped[str] = mapped_column(String(200), index=True)
    status_code: Mapped[int] = mapped_column(Integer)
    duration_ms: Mapped[float] = mapped_column(Double)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, index=True)


# ---- Official reference data (Stage 2) ----------------------------------------------
class PriceIndexPoint(Base):
    """One quarter of an official house-price index (e.g. RBI HPI, NHB RESIDEX) for a city.
    Index levels are only comparable within the same series and base year."""
    __tablename__ = "price_index_points"
    id: Mapped[int] = mapped_column(primary_key=True)
    series: Mapped[str] = mapped_column(String(30))           # RBI_HPI / NHB_RESIDEX
    geography: Mapped[str] = mapped_column(String(80))        # e.g. Ahmedabad
    period: Mapped[str] = mapped_column(String(10))           # e.g. 2025Q4 (calendar quarter)
    value: Mapped[float] = mapped_column(Double)               # index level as published
    base: Mapped[str | None] = mapped_column(String(40))      # e.g. "2017-18=100"
    yoy_pct: Mapped[float | None] = mapped_column(Double)      # year-on-year change, as published
    source_id: Mapped[int | None] = mapped_column(ForeignKey("data_sources.id"))
    source_url: Mapped[str | None] = mapped_column(String(500))
    published_on: Mapped[date | None] = mapped_column(Date)
    import_job_id: Mapped[int | None] = mapped_column(ForeignKey("import_jobs.id", ondelete="SET NULL"), index=True)
    __table_args__ = (UniqueConstraint("series", "geography", "period", name="uq_index_point"),)


class GuidanceRate(Base):
    """Government guidance rate (Jantri) for a zone inside a locality. For stamp duty, NOT a market price."""
    __tablename__ = "guidance_rates"
    id: Mapped[int] = mapped_column(primary_key=True)
    locality_id: Mapped[int] = mapped_column(ForeignKey("localities.id"), index=True)
    zone: Mapped[str] = mapped_column(String(200))            # zone / survey area as printed in the Jantri
    rate_kind: Mapped[str] = mapped_column(String(30))        # land / residential_built / commercial_built
    rate_per_sqm: Mapped[float] = mapped_column(Double)        # ₹ per square metre, as published
    effective_from: Mapped[date | None] = mapped_column(Date)
    checked_on: Mapped[date] = mapped_column(Date)
    source_id: Mapped[int | None] = mapped_column(ForeignKey("data_sources.id"))
    source_url: Mapped[str | None] = mapped_column(String(500))
    import_job_id: Mapped[int | None] = mapped_column(ForeignKey("import_jobs.id", ondelete="SET NULL"), index=True)
    __table_args__ = (CheckConstraint("rate_per_sqm > 0", name="ck_guidance_rate_pos"),)
