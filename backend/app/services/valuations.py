"""Creates a property record + runs the valuation pipeline + stores the result."""
from __future__ import annotations

from datetime import date

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..engines import pipeline
from ..models import DataSource, Locality, Project, Property, User, ValuationResult
from ..schemas import PropertyIn


def user_source_id(db: Session) -> int | None:
    return db.scalar(select(DataSource.id).where(DataSource.name == "User submissions"))


def create_valuation(db: Session, user: User | None, inp: PropertyIn) -> ValuationResult:
    loc = db.get(Locality, inp.locality_id)
    if not loc:
        raise HTTPException(404, "Locality not found. This prototype covers 5 Ahmedabad localities.")
    project = None
    if inp.project_name:
        project = db.scalars(select(Project).where(Project.name.ilike(inp.project_name.strip()))).first()
    prop = Property(
        property_type=inp.property_type, city=loc.city, locality_id=loc.id,
        project_id=project.id if project else None, address=inp.address,
        latitude=inp.latitude or (project.latitude if project else loc.latitude),
        longitude=inp.longitude or (project.longitude if project else loc.longitude),
        bhk=inp.bhk, carpet_area=inp.carpet_area, built_up_area=inp.built_up_area,
        super_built_up_area=inp.super_built_up_area, building_age=inp.building_age, floor=inp.floor,
        total_floors=inp.total_floors, furnishing=inp.furnishing, parking=inp.parking,
        condition=inp.condition, amenities=inp.amenities, source_id=user_source_id(db),
        collected_at=date.today(), verification_status="unverified", is_synthetic=False,
        created_by=user.id if user else None,
    )
    db.add(prop)
    db.flush()  # assigns the property ID

    subject = {c: getattr(prop, c) for c in
               ("property_type", "locality_id", "bhk", "carpet_area", "building_age", "floor", "total_floors",
                "furnishing", "condition", "parking", "amenities", "latitude", "longitude", "project_id",
                "super_built_up_area")}
    result = pipeline.run_valuation(db, subject, inp.asking_price)
    result["property"] = {"id": prop.id, **inp.model_dump(), "latitude": prop.latitude, "longitude": prop.longitude,
                          "locality_name": loc.name,
                          "project_matched": project.name if project else None}
    v = ValuationResult(
        user_id=user.id if user else None, property_id=prop.id, model_version=result["model_version"],
        estimated_value=result["estimated_value"], min_value=result["min_value"], max_value=result["max_value"],
        price_per_sqft=result["price_per_sqft"], asking_price=inp.asking_price,
        asking_gap_pct=result["asking_gap_pct"], confidence_level=result["confidence_level"],
        confidence_score=result["confidence_score"], result=result, data_label="synthetic_demo",
    )
    db.add(v)
    db.commit()
    db.refresh(v)
    return v


def to_summary(v: ValuationResult) -> dict:
    p = v.result.get("property", {})
    return {
        "id": v.id, "created_at": v.created_at.isoformat(), "property_id": v.property_id,
        "title": property_title(p), "locality": p.get("locality_name"), "property_type": p.get("property_type"),
        "bhk": p.get("bhk"), "carpet_area": p.get("carpet_area"),
        "estimated_value": v.estimated_value, "min_value": v.min_value, "max_value": v.max_value,
        "price_per_sqft": v.price_per_sqft, "asking_price": v.asking_price, "asking_gap_pct": v.asking_gap_pct,
        "confidence_level": v.confidence_level, "investment_score": v.result.get("investment_score", {}).get("score"),
        "data_label": v.data_label,
    }


def property_title(p: dict) -> str:
    bhk = f"{p['bhk']} BHK " if p.get("bhk") else ""
    return f"{bhk}{p.get('property_type', 'Property')} · {p.get('locality_name', '')}"


def get_owned(db: Session, user: User, valuation_id: int) -> ValuationResult:
    v = db.get(ValuationResult, valuation_id)
    if not v or (v.user_id != user.id and user.role != "admin"):
        raise HTTPException(404, "Valuation not found.")
    return v
