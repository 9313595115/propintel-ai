"""
Input validation (Pydantic). Anything a user sends is checked here BEFORE it
reaches business logic: types, ranges, allowed values, cross-field rules.
Invalid input gets a clear 422 error instead of corrupting data.
"""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from .synthetic import AMENITIES

PropertyType = Literal["Apartment", "Villa", "Independent House", "Plot", "Commercial"]
Furnishing = Literal["Unfurnished", "Semi-Furnished", "Fully-Furnished"]
Condition = Literal["Needs Renovation", "Average", "Good", "Excellent"]


class StrictIn(BaseModel):
    """Base for request bodies: unknown fields are rejected (a typo becomes a clear error, not a silent default)."""
    model_config = ConfigDict(extra="forbid")


class RegisterIn(StrictIn):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    consent: bool = Field(description="Agreement to Terms & Privacy Notice (required)")
    marketing_opt_in: bool = False

    @field_validator("password")
    @classmethod
    def strong(cls, v: str) -> str:
        if not (any(c.isdigit() for c in v) and any(c.isalpha() for c in v)):
            raise ValueError("Password must contain letters and numbers.")
        return v

    @field_validator("consent")
    @classmethod
    def must_consent(cls, v: bool) -> bool:
        if not v:
            raise ValueError("You must accept the Privacy Notice and Terms to create an account.")
        return v


class LoginIn(StrictIn):
    email: EmailStr
    password: str = Field(max_length=128)


class PropertyIn(StrictIn):
    city: str = Field(default="Ahmedabad", max_length=80)
    locality_id: int = Field(gt=0)
    address: str | None = Field(default=None, max_length=300)
    latitude: float | None = Field(default=None, ge=20.0, le=24.8)     # Gujarat bounds
    longitude: float | None = Field(default=None, ge=68.0, le=74.6)
    property_type: PropertyType
    bhk: int | None = Field(default=None, ge=1, le=10)
    carpet_area: float = Field(gt=100, le=50000)
    built_up_area: float | None = Field(default=None, gt=0, le=60000)
    super_built_up_area: float | None = Field(default=None, gt=0, le=80000)
    building_age: int = Field(default=0, ge=0, le=100)
    floor: int | None = Field(default=None, ge=0, le=120)
    total_floors: int | None = Field(default=None, ge=1, le=120)
    furnishing: Furnishing = "Unfurnished"
    parking: int = Field(default=1, ge=0, le=10)
    condition: Condition = "Good"
    amenities: list[str] = Field(default_factory=list, max_length=20)
    project_name: str | None = Field(default=None, max_length=200)
    asking_price: float | None = Field(default=None, ge=100_000, le=5e9,
                                       description="Seller asking price in rupees (₹1 lakh to ₹500 crore)")

    @field_validator("amenities")
    @classmethod
    def known_amenities(cls, v: list[str]) -> list[str]:
        bad = [a for a in v if a not in AMENITIES]
        if bad:
            raise ValueError(f"Unknown amenities: {bad}")
        return sorted(set(v))

    @model_validator(mode="after")
    def cross_checks(self):
        if self.property_type in ("Apartment", "Villa", "Independent House") and not self.bhk:
            raise ValueError("BHK is required for residential property types.")
        if self.property_type in ("Plot", "Commercial"):
            self.bhk = None
        if self.built_up_area and self.built_up_area < self.carpet_area:
            raise ValueError("Built-up area cannot be smaller than carpet area.")
        if self.super_built_up_area and self.super_built_up_area < (self.built_up_area or self.carpet_area):
            raise ValueError("Super built-up area cannot be smaller than built-up/carpet area.")
        if self.floor is not None and self.total_floors is not None and self.floor > self.total_floors:
            raise ValueError("Floor number cannot exceed total floors.")
        if self.property_type == "Plot":
            self.floor, self.total_floors, self.building_age, self.parking = None, None, 0, 0
        return self


class ForecastIn(StrictIn):
    valuation_id: int | None = None
    locality_id: int | None = None
    infrastructure_impact_pp: float = Field(default=0, ge=-5, le=5)
    interest_rate_change_pp: float = Field(default=0, ge=-5, le=5)
    employment_growth_pp: float = Field(default=0, ge=-5, le=5)
    use_supply_adjustment: bool = True
    use_rental_demand_adjustment: bool = True


class CompareIn(StrictIn):
    valuation_ids: list[int] = Field(min_length=2, max_length=4)


class ChatMessage(StrictIn):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=4000)


class ChatIn(StrictIn):
    message: str = Field(min_length=1, max_length=2000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=20)
    valuation_id: int | None = None
    compare_valuation_ids: list[int] = Field(default_factory=list, max_length=4)


class SaveIn(StrictIn):
    valuation_id: int
    nickname: str | None = Field(default=None, max_length=120)
    notes: str | None = Field(default=None, max_length=2000)


class SubscribeIn(StrictIn):
    plan_code: str = Field(max_length=30)


class UserPatch(StrictIn):
    role: Literal["user", "professional", "admin"] | None = None
    is_active: bool | None = None


class PlanPatch(StrictIn):
    price_inr: int | None = Field(default=None, ge=0, le=10_000_000)
    is_active: bool | None = None


class DataSourceIn(StrictIn):
    name: str = Field(min_length=2, max_length=200)
    source_type: Literal["government", "licensed_provider", "partner", "user", "synthetic", "other"]
    url: str | None = Field(default=None, max_length=500)
    licence_status: Literal["public_domain", "licensed", "permission_granted", "pending", "not_permitted", "internal"] = "pending"
    verification_status: Literal["unverified", "partially_verified", "verified", "synthetic"] = "unverified"
    freshness_days: int | None = Field(default=None, ge=0, le=3650)
    quality_score: float | None = Field(default=None, ge=0, le=100)
    notes: str | None = Field(default=None, max_length=2000)
    is_active: bool = True
