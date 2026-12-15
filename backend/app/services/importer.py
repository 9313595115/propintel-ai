"""
Data import (CSV / Excel), used from Admin → Imports.

Five kinds of file can be imported:
  prices          sale prices and asking prices of individual properties
  index           an official city house-price index (RBI HPI, NHB RESIDEX), one row per quarter
  guidance        government guidance rates (Jantri) for zones inside a locality
  infrastructure  official infrastructure facts (metro, roads...) with a link and a date
  project         RERA-registered projects

Safety rules applied to every import (Stage 2 audit, items I1-I9):
  I1  the data source must have a licence that allows use (public domain, licensed, permission granted, internal)
  I2  the source type limits which price types it may supply (a listings feed can't supply "verified sales")
  I3  duplicates are skipped for sales AND listings, within the file and against earlier imports
  I4  "preview" runs every check and reports the result without saving anything; every saved import can be undone
  I5  locality names are matched loosely ("S.G. Highway" = "SG Highway") and known alternative spellings are accepted
  I6  areas may be in sq ft, sq m or sq yd, and on a carpet, built-up or super built-up basis
  I7  the index / guidance / infrastructure / project kinds above
  I8  files containing personal data (buyer/seller names, phone, email, PAN, Aadhaar) are refused outright
  I9  (in datastore.py) imported real data is kept apart from the synthetic demo data in analytics

Every row is validated and every problem is reported with its spreadsheet row number.
Nothing fails silently, and price history is never overwritten.
"""
from __future__ import annotations

import difflib
import hashlib
import io
import re
from datetime import date

import pandas as pd
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from ..engines import datastore
from ..models import (
    CONDITIONS, FURNISHING, INDEX_SERIES, INFRA_STATUS, PRICE_TYPES_BY_SOURCE, PROPERTY_TYPES, USABLE_LICENCES,
    DataSource, Developer, GuidanceRate, ImportJob, Infrastructure, Listing, Locality, PriceIndexPoint, Project,
    Property, Transaction,
)

KINDS = ("prices", "index", "guidance", "infrastructure", "project")

REQUIRED = {
    "prices": ["locality", "property_type", "area", "price", "date", "price_type"],
    "index": ["series", "geography", "period", "value", "source_url"],
    "guidance": ["locality", "zone", "rate_kind", "rate_per_sqm", "checked_on", "source_url"],
    "infrastructure": ["name", "category", "status", "source_url", "as_of"],
    "project": ["name", "locality", "source_url"],
}

# Which kinds of data source may supply each kind of file (I2).
SOURCE_TYPES_FOR_KIND = {
    "prices": ("government", "licensed_provider", "partner", "user", "synthetic"),
    "index": ("government",),
    "guidance": ("government",),
    "infrastructure": ("government", "licensed_provider"),
    "project": ("government", "licensed_provider", "partner"),
}

TRANSACTION_TYPES = ("verified_transaction", "reported_transaction", "user_submitted", "synthetic_demo")
LISTING_TYPES = ("advertised_listing", "developer_quote", "synthetic_demo")

SQFT_PER = {"sqft": 1.0, "sqm": 10.7639, "sqyd": 9.0}
AREA_BASIS = ("carpet", "built_up", "super_built_up")
RATE_KINDS = ("land", "residential_built", "commercial_built")
INFRA_CATEGORIES = ("metro", "rail", "highway", "road", "airport", "school", "hospital", "employment", "retail", "park", "other")

TEMPLATES = {
    "prices": (
        "locality,property_type,bhk,area,area_unit,area_basis,price,date,price_type,record_kind,building_age,floor,total_floors,furnishing,condition,parking\n"
        "Gota,Apartment,2,640,sqft,carpet,3950000,2026-10-15,reported_transaction,transaction,6,4,10,Unfurnished,Good,1\n"
        "Shela,Apartment,3,1450,sqft,super_built_up,7400000,2026-11-02,advertised_listing,listing,1,8,14,Semi-Furnished,Excellent,1\n"
    ),
    "index": (
        "series,geography,period,value,base,yoy_pct,published_on,source_url\n"
        "NHB_RESIDEX,Ahmedabad,2025Q4,<index value as printed>,2017-18=100,<yoy % as printed>,<date of release>,<link to the release>\n"
    ),
    "guidance": (
        "locality,zone,rate_kind,rate_per_sqm,effective_from,checked_on,source_url\n"
        "Gota,<zone / survey area as printed>,residential_built,<₹ per sq m as printed>,2023-04-15,<date you checked>,<link to GARVI page>\n"
    ),
    "infrastructure": (
        "name,category,status,locality,details,latitude,longitude,as_of,source_url\n"
        "<project or facility name>,metro,approved,,<one-line fact as stated by the source>,,,<date you checked>,<official link>\n"
    ),
    "project": (
        "name,locality,rera_id,developer,launch_year,total_units,latitude,longitude,source_url\n"
        "<project name as registered>,Shela,<RERA registration no.>,<developer>,2024,<units>,,,<GujRERA page link>\n"
    ),
}

# I8: column names that suggest personal data. Matched on whole words of the column name.
_PERSONAL = re.compile(
    r"(^|_)(buyer|seller|owner|purchaser|vendor|vendee|tenant|landlord|party|name|phone|mobile|contact|email|"
    r"pan|aadhaar|aadhar|uid|dob|birth)(_|$)")
_ALLOWED_NAME_COLS = {"name", "project_name", "locality_name", "developer_name", "project", "developer"}


class ImportRefused(ValueError):
    """The whole file is refused (wrong licence, personal data, missing columns...)."""


def _norm(s: str) -> str:
    """Loose locality key: 'S.G. Highway' -> 'highway sg', 'Bopal (South)' -> 'bopal south'."""
    s = str(s).lower().replace(".", "")
    return " ".join(sorted(re.findall(r"[a-z0-9]+", s)))


class LocalityMatcher:
    def __init__(self, db: Session):
        self.by_key: dict[str, Locality] = {}
        self.names: list[str] = []
        for loc in db.scalars(select(Locality)):
            self.names.append(loc.name)
            for alias in [loc.name, loc.slug.replace("-", " "), *(loc.aliases or [])]:
                self.by_key[_norm(alias)] = loc

    def find(self, raw) -> Locality:
        key = _norm(raw)
        if key in self.by_key:
            return self.by_key[key]
        guess = difflib.get_close_matches(str(raw), self.names, n=1, cutoff=0.6)
        hint = f" Did you mean '{guess[0]}'?" if guess else ""
        raise ValueError(f"Unknown locality '{raw}'.{hint} The pilot covers: {', '.join(sorted(self.names))}.")


def _blank(v) -> bool:
    return v is None or (isinstance(v, float) and pd.isna(v)) or (not isinstance(v, (int, float)) and not str(v).strip())


def _text(row, k, default=None):
    v = row.get(k)
    return default if _blank(v) else str(v).strip()


def _num(row, k, cast=float):
    v = row.get(k)
    if _blank(v):
        return None
    try:
        return cast(float(str(v).replace(",", "")))
    except ValueError:
        raise ValueError(f"'{k}' must be a number (got '{v}')")


def _date(row, k, required=True):
    v = row.get(k)
    if _blank(v):
        if required:
            raise ValueError(f"'{k}' is required")
        return None
    try:
        d = pd.to_datetime(v).date()
    except (ValueError, TypeError):
        raise ValueError(f"'{k}' is not a date (got '{v}')")
    if d > date.today() or d.year < 1990:
        raise ValueError(f"'{k}' must be between 1990 and today")
    return d


def _url(row, k="source_url"):
    u = _text(row, k)
    if not u or not re.match(r"^https?://", u):
        raise ValueError(f"'{k}' must be a web link (http/https) where the fact can be checked")
    return u[:500]


def _hash(*parts) -> str:
    return hashlib.sha256("|".join(str(p) for p in parts).encode()).hexdigest()


def _read(filename: str, content: bytes) -> pd.DataFrame:
    try:
        if filename.lower().endswith((".xlsx", ".xls")):
            df = pd.read_excel(io.BytesIO(content), dtype=object)
        else:
            df = pd.read_csv(io.BytesIO(content), dtype=object)
    except Exception as e:  # unreadable file
        raise ImportRefused(f"Could not read the file: {e}")
    df.columns = [re.sub(r"\s+", "_", str(c).strip().lower()) for c in df.columns]
    # Older template used "carpet_area"; keep accepting it.
    if "area" not in df.columns and "carpet_area" in df.columns:
        df = df.rename(columns={"carpet_area": "area"})
    return df


def check_file(df: pd.DataFrame, kind: str, source: DataSource) -> None:
    """Whole-file checks (I1, I2, I8). Raise ImportRefused with a plain message."""
    personal = [c for c in df.columns if c not in _ALLOWED_NAME_COLS and _PERSONAL.search(c)]
    if personal:
        raise ImportRefused(
            f"This file has columns that look like personal data: {', '.join(personal)}. "
            "PropIntel does not store buyers', sellers' or owners' names, phone numbers, emails or ID numbers. "
            "Delete those columns and upload again.")
    if source.licence_status not in USABLE_LICENCES:
        raise ImportRefused(
            f"The source '{source.name}' has licence status '{source.licence_status}'. Data can only be imported once "
            "its licence is recorded as public domain, licensed, permission granted or internal (Admin → Data sources).")
    if source.source_type not in SOURCE_TYPES_FOR_KIND[kind]:
        raise ImportRefused(
            f"A '{source.source_type}' source can't supply {kind} data. "
            f"Allowed source types for this kind of file: {', '.join(SOURCE_TYPES_FOR_KIND[kind])}.")
    missing = [c for c in REQUIRED[kind] if c not in df.columns]
    if missing:
        raise ImportRefused(f"Missing required columns: {', '.join(missing)}. Download the template for this kind of file.")


# ---- Row handlers: each validates one row and adds it to the session (or raises ValueError) ----------
class _Ctx:
    def __init__(self, db: Session, source: DataSource, job: ImportJob, loading_pct: float | None):
        self.db, self.source, self.job, self.loading_pct = db, source, job, loading_pct
        self.localities = LocalityMatcher(db)
        self.seen: set[str] = set()
        self.existing: set[str] = set()
        self.preview: list[dict] = []


def _prices_setup(ctx: _Ctx):
    ctx.existing = set(ctx.db.scalars(select(Transaction.dedupe_hash).where(Transaction.dedupe_hash.isnot(None))))
    ctx.existing |= set(ctx.db.scalars(select(Listing.dedupe_hash).where(Listing.dedupe_hash.isnot(None))))


def _prices_row(ctx: _Ctx, row) -> str:
    loc = ctx.localities.find(row["locality"])
    ptype = _text(row, "property_type")
    if ptype not in PROPERTY_TYPES:
        raise ValueError(f"property_type must be one of {', '.join(PROPERTY_TYPES)}")
    kind = (_text(row, "record_kind", "transaction")).lower()
    if kind not in ("transaction", "listing"):
        raise ValueError("record_kind must be 'transaction' or 'listing'")
    price_type = _text(row, "price_type")
    allowed_for_source = PRICE_TYPES_BY_SOURCE.get(ctx.source.source_type, ())
    if price_type not in allowed_for_source:
        raise ValueError(f"price_type '{price_type}' can't come from a '{ctx.source.source_type}' source "
                         f"(allowed: {', '.join(allowed_for_source) or 'none'})")
    allowed_for_kind = TRANSACTION_TYPES if kind == "transaction" else LISTING_TYPES
    if price_type not in allowed_for_kind:
        raise ValueError(f"a {kind} row can't have price_type '{price_type}' (allowed: {', '.join(allowed_for_kind)})")

    # I6: units and area basis
    unit = (_text(row, "area_unit", "sqft")).lower().replace(" ", "").replace(".", "")
    unit = {"sqfeet": "sqft", "sft": "sqft", "sqmt": "sqm", "sqmetre": "sqm", "sqyard": "sqyd", "sqyards": "sqyd"}.get(unit, unit)
    if unit not in SQFT_PER:
        raise ValueError("area_unit must be sqft, sqm or sqyd")
    basis = (_text(row, "area_basis", "carpet")).lower().replace("-", "_").replace(" ", "_")
    if basis not in AREA_BASIS:
        raise ValueError("area_basis must be carpet, built_up or super_built_up")
    area = _num(row, "area")
    if area is None:
        raise ValueError("'area' is required")
    area_sqft = area * SQFT_PER[unit]
    built = super_ = None
    if basis == "carpet":
        carpet = area_sqft
    else:
        if ctx.loading_pct is None:
            raise ValueError(f"area is {basis.replace('_', '-')}: enter this file's loading % so carpet area can be "
                             "estimated (e.g. 30 means super built-up = carpet × 1.30)")
        carpet = area_sqft / (1 + ctx.loading_pct / 100)
        if basis == "built_up":
            built = area_sqft
        else:
            super_ = area_sqft
    if not (100 < carpet < 50000):
        raise ValueError("carpet area out of range (100–50,000 sq ft after conversion)")
    price = _num(row, "price")
    if price is None or not (1e5 <= price <= 5e9):
        raise ValueError("price out of range (₹1 lakh – ₹500 crore)")
    d = _date(row, "date")
    psf = price / carpet
    if not (1000 <= psf <= 100000):
        raise ValueError(f"price per sq ft of carpet ₹{psf:,.0f} looks implausible")
    furn, cond = _text(row, "furnishing", "Unfurnished"), _text(row, "condition", "Good")
    if furn not in FURNISHING or cond not in CONDITIONS:
        raise ValueError("invalid furnishing or condition value")

    h = _hash(loc.id, f"{carpet:.0f}", f"{price:.0f}", d, price_type, kind)
    if h in ctx.seen or h in ctx.existing:
        return "duplicate"
    ctx.seen.add(h)
    lat, lon = _num(row, "latitude"), _num(row, "longitude")
    verified = price_type == "verified_transaction"
    prop = Property(property_type=ptype, city=loc.city, locality_id=loc.id, bhk=_num(row, "bhk", int),
                    carpet_area=round(carpet, 1), built_up_area=built, super_built_up_area=super_,
                    building_age=_num(row, "building_age", int) or 0, floor=_num(row, "floor", int),
                    total_floors=_num(row, "total_floors", int), furnishing=furn, condition=cond,
                    parking=_num(row, "parking", int) or 0, amenities=[],
                    latitude=lat if lat is not None else loc.latitude, longitude=lon if lon is not None else loc.longitude,
                    source_id=ctx.source.id, collected_at=date.today(),
                    verification_status="verified" if verified else "unverified",
                    is_synthetic=price_type == "synthetic_demo", import_job_id=ctx.job.id)
    ctx.db.add(prop)
    ctx.db.flush()
    if kind == "listing":
        ctx.db.add(Listing(property_id=prop.id, locality_id=loc.id, asking_price=price, price_per_sqft=psf,
                           price_type=price_type, listed_date=d, source_id=ctx.source.id, dedupe_hash=h))
    else:
        ctx.db.add(Transaction(property_id=prop.id, locality_id=loc.id, price=price, price_per_sqft=psf,
                               price_type=price_type, transaction_date=d, source_id=ctx.source.id,
                               verification_status=prop.verification_status, dedupe_hash=h))
    ctx.preview.append({"locality": loc.name, "type": ptype, "record": kind, "price_type": price_type,
                        "carpet_sqft": round(carpet), "price": price, "date": d.isoformat()})
    return "imported"


def _index_row(ctx: _Ctx, row) -> str:
    series = _text(row, "series", "").upper()
    if series not in INDEX_SERIES:
        raise ValueError(f"series must be one of {', '.join(INDEX_SERIES)}")
    geo = _text(row, "geography")
    period = (_text(row, "period", "")).upper().replace("-", "").replace(" ", "")
    if not re.fullmatch(r"(19|20)\d\dQ[1-4]", period):
        raise ValueError("period must be a calendar quarter like 2025Q4 (Oct–Dec 2025)")
    value = _num(row, "value")
    if value is None or value <= 0:
        raise ValueError("value must be the index level as published (a positive number)")
    yoy = _num(row, "yoy_pct")
    url = _url(row)
    existing = ctx.db.scalar(select(PriceIndexPoint).where(PriceIndexPoint.series == series,
                                                           PriceIndexPoint.geography == geo, PriceIndexPoint.period == period))
    key = f"{series}|{geo}|{period}"
    if key in ctx.seen or (existing and abs(existing.value - value) < 1e-9):
        return "duplicate"
    if existing:
        raise ValueError(f"{series} {geo} {period} is already stored as {existing.value}. Published revisions are not "
                         "overwritten automatically: undo the earlier import first if the source has revised it.")
    ctx.seen.add(key)
    ctx.db.add(PriceIndexPoint(series=series, geography=geo, period=period, value=value, base=_text(row, "base"),
                               yoy_pct=yoy, source_id=ctx.source.id, source_url=url,
                               published_on=_date(row, "published_on", required=False), import_job_id=ctx.job.id))
    ctx.preview.append({"series": series, "geography": geo, "period": period, "value": value, "yoy_pct": yoy})
    return "imported"


def _guidance_row(ctx: _Ctx, row) -> str:
    loc = ctx.localities.find(row["locality"])
    zone = _text(row, "zone")
    if not zone:
        raise ValueError("'zone' is required (as printed in the Jantri)")
    kind = (_text(row, "rate_kind", "")).lower()
    if kind not in RATE_KINDS:
        raise ValueError(f"rate_kind must be one of {', '.join(RATE_KINDS)}")
    rate = _num(row, "rate_per_sqm")
    if rate is None or not (100 <= rate <= 5_000_000):
        raise ValueError("rate_per_sqm must be ₹ per square metre as published (₹100 – ₹50,00,000)")
    checked = _date(row, "checked_on")
    key = f"{loc.id}|{zone.lower()}|{kind}|{rate}|{checked}"
    if key in ctx.seen:
        return "duplicate"
    ctx.seen.add(key)
    ctx.db.add(GuidanceRate(locality_id=loc.id, zone=zone[:200], rate_kind=kind, rate_per_sqm=rate,
                            effective_from=_date(row, "effective_from", required=False), checked_on=checked,
                            source_id=ctx.source.id, source_url=_url(row), import_job_id=ctx.job.id))
    ctx.preview.append({"locality": loc.name, "zone": zone, "rate_kind": kind, "rate_per_sqm": rate})
    return "imported"


def _infra_row(ctx: _Ctx, row) -> str:
    name = _text(row, "name")
    if not name:
        raise ValueError("'name' is required")
    cat = (_text(row, "category", "")).lower()
    if cat not in INFRA_CATEGORIES:
        raise ValueError(f"category must be one of {', '.join(INFRA_CATEGORIES)}")
    status = (_text(row, "status", "")).lower().replace(" ", "_")
    if status not in INFRA_STATUS or status == "placeholder":
        raise ValueError("status must be operational, under_construction, approved or proposed")
    loc = ctx.localities.find(row["locality"]) if not _blank(row.get("locality")) else None
    key = f"{name.lower()}|{loc.id if loc else ''}|{status}"
    same_place = (Infrastructure.locality_id == loc.id) if loc else Infrastructure.locality_id.is_(None)
    if key in ctx.seen or ctx.db.scalar(select(Infrastructure.id).where(
            Infrastructure.name == name, Infrastructure.status == status, same_place)):
        return "duplicate"
    ctx.seen.add(key)
    ctx.db.add(Infrastructure(locality_id=loc.id if loc else None, name=name[:200], category=cat, status=status,
                              details=_text(row, "details"), latitude=_num(row, "latitude"),
                              longitude=_num(row, "longitude"), distance_km=_num(row, "distance_km"),
                              data_label="official", source_id=ctx.source.id, source_url=_url(row),
                              as_of=_date(row, "as_of"), import_job_id=ctx.job.id))
    ctx.preview.append({"name": name, "category": cat, "status": status, "locality": loc.name if loc else "City-wide"})
    return "imported"


def _project_row(ctx: _Ctx, row) -> str:
    name = _text(row, "name")
    if not name:
        raise ValueError("'name' is required")
    loc = ctx.localities.find(row["locality"])
    rera = _text(row, "rera_id")
    dup_q = select(Project.id).where(Project.rera_id == rera) if rera else \
        select(Project.id).where(Project.name == name, Project.locality_id == loc.id)
    key = rera or f"{name.lower()}|{loc.id}"
    if key in ctx.seen or ctx.db.scalar(dup_q):
        return "duplicate"
    ctx.seen.add(key)
    dev = None
    dev_name = _text(row, "developer")
    if dev_name:
        dev = ctx.db.scalar(select(Developer).where(Developer.name == dev_name))
        if not dev:
            dev = Developer(name=dev_name[:200], is_synthetic=False, source_id=ctx.source.id)
            ctx.db.add(dev)
            ctx.db.flush()
    year = _num(row, "launch_year", int)
    if year is not None and not (1990 <= year <= date.today().year + 1):
        raise ValueError("launch_year looks wrong")
    ctx.db.add(Project(name=name[:200], locality_id=loc.id, developer_id=dev.id if dev else None, rera_id=rera,
                       launch_year=year, total_units=_num(row, "total_units", int), amenities=[],
                       latitude=_num(row, "latitude"), longitude=_num(row, "longitude"), is_synthetic=False,
                       source_id=ctx.source.id, source_url=_url(row), import_job_id=ctx.job.id))
    ctx.preview.append({"name": name, "locality": loc.name, "rera_id": rera})
    return "imported"


HANDLERS = {"prices": (_prices_setup, _prices_row), "index": (None, _index_row), "guidance": (None, _guidance_row),
            "infrastructure": (None, _infra_row), "project": (None, _project_row)}


def run_import(db: Session, filename: str, content: bytes, source: DataSource, user_id: int | None,
               kind: str = "prices", dry_run: bool = False, loading_pct: float | None = None) -> dict:
    """Validate and (unless dry_run) save a file. Returns a summary dict. A preview saves nothing."""
    if kind not in KINDS:
        raise ImportRefused(f"Unknown import kind '{kind}'")
    job = ImportJob(user_id=user_id, filename=filename[:255], source_id=source.id, kind=kind, status="running")
    try:
        df = _read(filename, content)
        check_file(df, kind, source)
    except ImportRefused as e:
        if dry_run:
            return {"preview": True, "status": "refused", "refused": str(e), "rows_total": 0, "rows_imported": 0,
                    "rows_duplicate": 0, "rows_invalid": 0, "errors": [], "sample": []}
        job.status, job.errors = "failed", [{"row": None, "error": str(e)}]
        db.add(job)
        db.commit()
        return _summary(job, [], refused=str(e))

    db.add(job)
    db.flush()  # gives the job an id, so every row can point back to it (needed for undo)
    ctx = _Ctx(db, source, job, loading_pct)
    setup, handle = HANDLERS[kind]
    if setup:
        setup(ctx)
    errors: list[dict] = []
    imported = dupes = 0
    for i, row in df.iterrows():
        rn = int(i) + 2  # spreadsheet row number (header = row 1)
        try:
            with db.no_autoflush:
                outcome = handle(ctx, row)
            if outcome == "duplicate":
                dupes += 1
            else:
                imported += 1
        except (ValueError, TypeError) as e:
            errors.append({"row": rn, "error": str(e)})
    job.rows_total, job.rows_imported, job.rows_duplicate, job.rows_invalid = len(df), imported, dupes, len(errors)
    job.errors = errors[:200]
    job.status = "completed" if not errors else ("failed" if imported == 0 and dupes == 0 else "partial")
    summary = _summary(job, ctx.preview[:10])
    if dry_run:
        db.rollback()  # a preview never saves anything
        summary["preview"] = True
        summary.pop("id", None)
        return summary
    db.commit()
    datastore.invalidate()
    return summary


def _summary(job: ImportJob, sample: list, refused: str | None = None) -> dict:
    return {"id": job.id, "kind": job.kind, "status": job.status, "rows_total": job.rows_total or 0,
            "rows_imported": job.rows_imported or 0, "rows_duplicate": job.rows_duplicate or 0,
            "rows_invalid": job.rows_invalid or 0, "errors": job.errors or [], "sample": sample,
            "refused": refused, "preview": False}


def undo_import(db: Session, job: ImportJob) -> int:
    """Remove everything a saved import added. Returns the number of rows removed."""
    if job.status not in ("completed", "partial"):
        raise ValueError(f"Only completed or partial imports can be undone (this one is '{job.status}').")
    removed = 0
    if job.kind == "prices":
        # Sales and listings are removed with their property (ON DELETE CASCADE).
        removed = db.execute(delete(Property).where(Property.import_job_id == job.id)).rowcount
    else:
        if job.kind == "project":  # valuations may point at an imported project: unlink them first
            ids = select(Project.id).where(Project.import_job_id == job.id)
            db.execute(update(Property).where(Property.project_id.in_(ids)).values(project_id=None))
        table = {"index": PriceIndexPoint, "guidance": GuidanceRate, "infrastructure": Infrastructure,
                 "project": Project}[job.kind]
        removed = db.execute(delete(table).where(table.import_job_id == job.id)).rowcount
    job.status = "undone"
    db.commit()
    datastore.invalidate()
    return removed
