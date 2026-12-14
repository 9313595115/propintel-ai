"""
CSV / Excel import of property price observations.

Required columns (case-insensitive):
  locality, property_type, carpet_area, price, date, price_type
Optional: bhk, building_age, floor, total_floors, furnishing, condition, parking,
          latitude, longitude, project, record_kind (transaction | listing; default transaction)

Each row is validated. Duplicates (same locality, area, price, date, type) are
skipped, both within the file and against existing records. A row-level error
report is stored in import_jobs so nothing fails silently.
"""
from __future__ import annotations

import hashlib
import io
from datetime import date

import pandas as pd
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..engines import datastore
from ..models import (
    CONDITIONS, FURNISHING, PRICE_TYPES, PROPERTY_TYPES, ImportJob, Listing, Locality, Property, Transaction,
)

REQUIRED = ["locality", "property_type", "carpet_area", "price", "date", "price_type"]
SAMPLE_CSV = (
    "locality,property_type,bhk,carpet_area,price,date,price_type,building_age,floor,total_floors,furnishing,condition,parking,record_kind\n"
    "Gota,Apartment,2,640,3950000,2026-10-15,user_submitted,6,4,10,Unfurnished,Good,1,transaction\n"
    "Shela,Apartment,3,980,7400000,2026-11-02,advertised_listing,1,8,14,Semi-Furnished,Excellent,1,listing\n"
)


def _hash(locality_id, area, price, d, ptype, kind) -> str:
    return hashlib.sha256(f"{locality_id}|{area:.0f}|{price:.0f}|{d}|{ptype}|{kind}".encode()).hexdigest()


def run_import(db: Session, filename: str, content: bytes, source_id: int | None, user_id: int | None) -> ImportJob:
    errors: list[dict] = []
    try:
        if filename.lower().endswith((".xlsx", ".xls")):
            df = pd.read_excel(io.BytesIO(content))
        else:
            df = pd.read_csv(io.BytesIO(content))
    except Exception as e:  # unreadable file
        job = ImportJob(user_id=user_id, filename=filename, source_id=source_id, status="failed",
                        errors=[{"row": None, "error": f"Could not read file: {e}"}])
        db.add(job)
        db.commit()
        return job

    df.columns = [str(c).strip().lower() for c in df.columns]
    missing = [c for c in REQUIRED if c not in df.columns]
    if missing:
        job = ImportJob(user_id=user_id, filename=filename, source_id=source_id, status="failed", rows_total=len(df),
                        rows_invalid=len(df), errors=[{"row": None, "error": f"Missing required columns: {missing}"}])
        db.add(job)
        db.commit()
        return job

    locs = {l.name.lower(): l for l in db.scalars(select(Locality))}
    existing = set(db.scalars(select(Transaction.dedupe_hash)).all())
    seen, imported, dupes = set(), 0, 0
    for i, row in df.iterrows():
        rn = int(i) + 2  # spreadsheet row number (header = row 1)
        try:
            loc = locs.get(str(row["locality"]).strip().lower())
            if not loc:
                raise ValueError(f"Unknown locality '{row['locality']}'")
            ptype = str(row["property_type"]).strip()
            if ptype not in PROPERTY_TYPES:
                raise ValueError(f"property_type must be one of {PROPERTY_TYPES}")
            price_type = str(row["price_type"]).strip()
            if price_type not in PRICE_TYPES:
                raise ValueError(f"price_type must be one of {PRICE_TYPES}")
            area, price = float(row["carpet_area"]), float(row["price"])
            if not (100 < area < 50000):
                raise ValueError("carpet_area out of range (100–50,000 sq ft)")
            if not (1e5 <= price <= 5e9):
                raise ValueError("price out of range (Rs. 1 lakh – 500 crore)")
            d = pd.to_datetime(row["date"]).date()
            if d > date.today() or d.year < 2000:
                raise ValueError("date must be between 2000 and today")
            psf = price / area
            if not (1000 <= psf <= 100000):
                raise ValueError(f"price per sq ft {psf:,.0f} looks implausible")
            def text(k, default):
                v = row.get(k)
                return default if v is None or pd.isna(v) or not str(v).strip() else str(v).strip()
            furn, cond = text("furnishing", "Unfurnished"), text("condition", "Good")
            if furn not in FURNISHING or cond not in CONDITIONS:
                raise ValueError("invalid furnishing or condition value")
            kind = text("record_kind", "transaction").lower()
            if kind not in ("transaction", "listing"):
                raise ValueError("record_kind must be 'transaction' or 'listing'")
            h = _hash(loc.id, area, price, d, ptype, kind)
            if h in seen or h in existing:
                dupes += 1
                continue
            seen.add(h)
            num = lambda k: None if k not in row or pd.isna(row[k]) else int(row[k])
            prop = Property(property_type=ptype, city=loc.city, locality_id=loc.id, bhk=num("bhk"), carpet_area=area,
                            building_age=num("building_age") or 0, floor=num("floor"), total_floors=num("total_floors"),
                            furnishing=furn, condition=cond, parking=num("parking") or 0, amenities=[],
                            latitude=float(row["latitude"]) if "latitude" in row and not pd.isna(row["latitude"]) else loc.latitude,
                            longitude=float(row["longitude"]) if "longitude" in row and not pd.isna(row["longitude"]) else loc.longitude,
                            source_id=source_id, collected_at=date.today(),
                            verification_status="verified" if price_type == "verified_transaction" else "unverified",
                            is_synthetic=price_type == "synthetic_demo")
            db.add(prop)
            db.flush()
            if kind == "listing":
                db.add(Listing(property_id=prop.id, locality_id=loc.id, asking_price=price, price_per_sqft=psf,
                               price_type=price_type, listed_date=d, source_id=source_id))
            else:
                db.add(Transaction(property_id=prop.id, locality_id=loc.id, price=price, price_per_sqft=psf,
                                   price_type=price_type, transaction_date=d, source_id=source_id,
                                   verification_status=prop.verification_status, dedupe_hash=h))
            imported += 1
        except (ValueError, TypeError) as e:
            errors.append({"row": rn, "error": str(e)})
    invalid = len(errors)
    status = "completed" if invalid == 0 else ("failed" if imported == 0 and dupes == 0 else "partial")
    job = ImportJob(user_id=user_id, filename=filename, source_id=source_id, status=status, rows_total=len(df),
                    rows_imported=imported, rows_duplicate=dupes, rows_invalid=invalid, errors=errors[:200])
    db.add(job)
    db.commit()
    datastore.invalidate()  # analytics see the new data immediately; retrain the model from the admin panel
    return job
