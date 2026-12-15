"""
SYNTHETIC DEMONSTRATION DATA GENERATOR
======================================

!!! Nothing produced by this file is real market data. !!!

It creates a believable-looking but entirely artificial dataset so the platform
can be demonstrated end to end before licensed data is available. Every record is
tagged price_type="synthetic_demo" and is_synthetic=True. Project and developer
names carry the "(Synthetic)" suffix.

Locality coordinates are approximate geographic centroids only (public geography).
The price levels, growth rates, yields and indicator scores below are ASSUMPTIONS
chosen for demonstration. They are not measurements of the Ahmedabad market.

The generator is deterministic (fixed random seed), so every install produces
the same demo dataset and the same demo results.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

import numpy as np

SEED = 42
START = date(2019, 1, 1)
END = date(2026, 11, 30)

AMENITIES = ["Lift", "Security", "Power Backup", "Gym", "Swimming Pool",
             "Clubhouse", "Garden", "Children's Play Area"]


@dataclass(frozen=True)
class LocalitySpec:
    slug: str
    name: str
    lat: float
    lon: float
    base_psf_2019: float      # synthetic carpet-area ₹/sq ft at start
    growth: float             # synthetic annual drift
    vol: float                # synthetic quarterly volatility
    rent_yield: float         # synthetic gross yield anchor
    listing_premium: float    # synthetic gap: asking vs transaction
    supply_score: int         # synthetic 0-100 (higher = more new supply)
    profile: dict


LOCALITIES: list[LocalitySpec] = [
    LocalitySpec("sg-highway", "SG Highway", 23.0300, 72.5070, 6800, 0.055, 0.030, 0.031, 0.10, 72,
                 {"connectivity": 9, "social_infrastructure": 8, "employment_access": 9, "rental_demand": 8,
                  "character": "Commercial-residential corridor (demo description)"}),
    LocalitySpec("prahlad-nagar", "Prahlad Nagar", 23.0120, 72.5110, 7600, 0.045, 0.025, 0.029, 0.08, 45,
                 {"connectivity": 8, "social_infrastructure": 9, "employment_access": 8, "rental_demand": 8,
                  "character": "Established residential & office area (demo description)"}),
    LocalitySpec("south-bopal", "South Bopal", 23.0120, 72.4700, 5000, 0.068, 0.035, 0.033, 0.11, 78,
                 {"connectivity": 7, "social_infrastructure": 8, "employment_access": 6, "rental_demand": 7,
                  "character": "Growing western residential suburb (demo description)"}),
    LocalitySpec("shela", "Shela", 22.9950, 72.4550, 4300, 0.078, 0.045, 0.034, 0.13, 85,
                 {"connectivity": 6, "social_infrastructure": 6, "employment_access": 5, "rental_demand": 6,
                  "character": "Emerging peripheral growth area (demo description)"}),
    LocalitySpec("gota", "Gota", 23.1020, 72.5420, 4100, 0.060, 0.035, 0.036, 0.10, 55,
                 {"connectivity": 7, "social_infrastructure": 7, "employment_access": 6, "rental_demand": 7,
                  "character": "Northern residential belt (demo description)"}),
]

PROJECT_WORDS = ["Aster", "Banyan", "Cedar", "Dahlia", "Elm", "Fern", "Grove", "Hazel", "Iris", "Juniper",
                 "Kesar", "Lotus", "Mogra", "Neem", "Orchid", "Peepal", "Quartz", "Rosewood", "Sandal", "Tulsi"]
PROJECT_SUFFIX = ["Residency", "Heights", "Greens", "Enclave"]
DEVELOPERS = [f"Demo Developer {c} (Synthetic)" for c in "ABCDEF"]

TYPE_MIX = {"Apartment": 0.74, "Villa": 0.08, "Independent House": 0.07, "Plot": 0.05, "Commercial": 0.06}
TYPE_MULT = {"Apartment": 1.0, "Villa": 1.16, "Independent House": 0.95, "Plot": 0.62, "Commercial": 1.32}
FURN_MULT = {"Unfurnished": 1.0, "Semi-Furnished": 1.03, "Fully-Furnished": 1.07}
COND_MULT = {"Needs Renovation": 0.90, "Average": 0.97, "Good": 1.0, "Excellent": 1.04}
RENT_FURN = {"Unfurnished": 1.0, "Semi-Furnished": 1.10, "Fully-Furnished": 1.25}


def years_since_start(d: date) -> float:
    return (d - START).days / 365.25


def locality_index(spec: LocalitySpec, d: date, shocks: np.ndarray) -> float:
    """Synthetic price level (₹/sq ft carpet) for a locality at a date."""
    t = years_since_start(d)
    q = min(int(t * 4), len(shocks) - 1)
    covid_dip = -0.05 if date(2020, 4, 1) <= d <= date(2021, 3, 31) else 0.0
    return spec.base_psf_2019 * np.exp(spec.growth * t + covid_dip + shocks[q])


def _rand_date(rng, start=START, end=END) -> date:
    return start + timedelta(days=int(rng.integers(0, (end - start).days)))


def _area_for(rng, ptype: str, bhk: int | None) -> float:
    if ptype == "Apartment":
        lo, hi = {1: (380, 560), 2: (590, 820), 3: (880, 1280), 4: (1350, 1900)}[bhk]
    elif ptype in ("Villa", "Independent House"):
        lo, hi = (1500, 3600)
    elif ptype == "Plot":
        lo, hi = (1200, 3600)
    else:  # Commercial
        lo, hi = (280, 2200)
    return float(round(rng.uniform(lo, hi), 0))


def _psf(rng, spec, d, shocks, ptype, area, age, floor, total_floors, furn, cond, parking, n_amen, proj_prem):
    base = locality_index(spec, d, shocks)
    age_m = max(0.70, 1 - 0.009 * age)
    if total_floors and total_floors > 1 and ptype == "Apartment":
        ratio = floor / total_floors
        floor_m = 0.97 if floor == 0 else (0.99 if floor == total_floors else 1 + 0.03 * ratio)
    else:
        floor_m = 1.0
    park_m = {0: 0.96, 1: 1.0}.get(parking, 1.02)
    amen_m = 1 + 0.008 * n_amen
    size_m = (area / 900) ** -0.06 if ptype != "Plot" else (area / 2000) ** -0.04
    noise = np.exp(rng.normal(0, 0.06))
    return (base * TYPE_MULT[ptype] * age_m * floor_m * FURN_MULT[furn] * COND_MULT[cond]
            * park_m * amen_m * size_m * proj_prem * noise)


def generate(n_transactions: int = 1500, n_listings: int = 320, n_rentals: int = 750) -> dict:
    """Return plain-Python dicts for every synthetic table. Seed.py writes them to the DB."""
    rng = np.random.default_rng(SEED)
    n_q = int(years_since_start(END) * 4) + 2
    shocks = {s.slug: np.cumsum(rng.normal(0, s.vol / 2.5, n_q)) * 0.35 for s in LOCALITIES}

    projects = []
    words = iter(PROJECT_WORDS)
    for spec in LOCALITIES:
        for _ in range(4):
            w = next(words)
            projects.append({
                "name": f"{w} {rng.choice(PROJECT_SUFFIX)} (Synthetic)",
                "locality": spec.slug,
                "developer": DEVELOPERS[int(rng.integers(0, len(DEVELOPERS)))],
                "launch_year": int(rng.integers(2008, 2024)),
                "total_units": int(rng.integers(80, 420)),
                "amenities": sorted(rng.choice(AMENITIES, size=int(rng.integers(3, 9)), replace=False).tolist()),
                "lat": spec.lat + rng.normal(0, 0.006),
                "lon": spec.lon + rng.normal(0, 0.006),
                "premium": float(np.exp(rng.normal(0, 0.05))),
            })
    spec_by_slug = {s.slug: s for s in LOCALITIES}
    proj_by_loc = {s.slug: [p for p in projects if p["locality"] == s.slug] for s in LOCALITIES}

    def make_property(spec: LocalitySpec, d: date) -> dict:
        ptype = rng.choice(list(TYPE_MIX), p=list(TYPE_MIX.values()))
        proj = proj_by_loc[spec.slug][int(rng.integers(0, 4))] if ptype == "Apartment" else None
        bhk = int(rng.choice([1, 2, 3, 4], p=[0.12, 0.40, 0.38, 0.10])) if ptype == "Apartment" else (
            int(rng.choice([3, 4, 5], p=[0.4, 0.45, 0.15])) if ptype in ("Villa", "Independent House") else None)
        area = _area_for(rng, ptype, bhk)
        if ptype == "Apartment":
            age = max(0, d.year - proj["launch_year"]) if proj else int(rng.integers(0, 20))
            total_floors = int(rng.choice([4, 7, 10, 12, 14, 18, 22]))
            floor = int(rng.integers(0, total_floors + 1))
        elif ptype == "Plot":
            age, total_floors, floor = 0, None, None
        else:
            age = int(rng.integers(0, 25))
            total_floors = int(rng.integers(1, 4)) if ptype != "Commercial" else int(rng.choice([3, 5, 8, 12]))
            floor = 0 if ptype != "Commercial" else int(rng.integers(0, total_floors + 1))
        furn = rng.choice(list(FURN_MULT), p=[0.55, 0.32, 0.13]) if ptype != "Plot" else "Unfurnished"
        cond = rng.choice(list(COND_MULT), p=[0.08, 0.30, 0.45, 0.17]) if ptype != "Plot" else "Good"
        parking = int(rng.choice([0, 1, 2], p=[0.15, 0.6, 0.25])) if ptype != "Plot" else 0
        amen = proj["amenities"] if proj else (
            sorted(rng.choice(AMENITIES, size=int(rng.integers(0, 4)), replace=False).tolist()) if ptype != "Plot" else [])
        lat = (proj["lat"] if proj else spec.lat) + rng.normal(0, 0.004)
        lon = (proj["lon"] if proj else spec.lon) + rng.normal(0, 0.004)
        return {
            "property_type": str(ptype), "locality": spec.slug, "project": proj["name"] if proj else None,
            "bhk": bhk, "carpet_area": area,
            "built_up_area": round(area * rng.uniform(1.12, 1.2)) if ptype != "Plot" else None,
            "super_built_up_area": round(area * rng.uniform(1.42, 1.62)) if ptype in ("Apartment", "Commercial") else None,
            "building_age": int(age), "floor": floor, "total_floors": total_floors, "furnishing": str(furn),
            "condition": str(cond), "parking": parking, "amenities": amen,
            "latitude": float(lat), "longitude": float(lon),
            "_proj_prem": proj["premium"] if proj else float(np.exp(rng.normal(0, 0.04))),
        }

    def price_for(p: dict, d: date) -> float:
        spec = spec_by_slug[p["locality"]]
        return _psf(rng, spec, d, shocks[spec.slug], p["property_type"], p["carpet_area"], p["building_age"],
                    p["floor"] or 0, p["total_floors"], p["furnishing"], p["condition"], p["parking"],
                    len(p["amenities"]), p["_proj_prem"])

    weights = np.array([1.2, 1.0, 1.1, 0.9, 0.8])
    loc_choice = lambda: LOCALITIES[int(rng.choice(5, p=weights / weights.sum()))]

    # -- transactions (one sale per synthetic property, spread over 2019-2026)
    sold = []
    for _ in range(n_transactions):
        spec = loc_choice()
        d = _rand_date(rng)
        p = make_property(spec, d)
        psf = price_for(p, d)
        sold.append({"property": p, "date": d, "psf": round(psf, 0), "price": round(psf * p["carpet_area"], -3)})

    # -- current listings: asking prices sit ABOVE transaction levels (listing premium)
    listings = []
    for _ in range(n_listings):
        spec = loc_choice()
        d = _rand_date(rng, date(2026, 6, 1), END)
        p = make_property(spec, d)
        psf = price_for(p, d) * (1 + spec.listing_premium + rng.normal(0, 0.04))
        listings.append({"property": p, "date": d, "psf": round(psf, 0), "price": round(psf * p["carpet_area"], -3)})

    # -- rentals (no plots)
    rentals = []
    while len(rentals) < n_rentals:
        spec = loc_choice()
        d = _rand_date(rng, date(2021, 1, 1), END)
        p = make_property(spec, d)
        if p["property_type"] == "Plot":
            continue
        value = price_for(p, d) * p["carpet_area"]
        y = spec.rent_yield * (1.25 if p["property_type"] == "Commercial" else 1.0) * np.exp(rng.normal(0, 0.10))
        rent = value * y / 12 * RENT_FURN[p["furnishing"]] / FURN_MULT[p["furnishing"]]
        rentals.append({"property": p, "date": d, "rent": float(round(rent, -2))})

    # -- infrastructure: explicit placeholders, NOT real project claims.
    # No made-up distances or map positions (Stage 2): a placeholder only says what still needs verifying.
    # Metro is no longer a placeholder: official metro facts are imported from data/official/.
    infra = []
    cats = [("highway", "Major arterial road access"), ("school", "Schools"), ("hospital", "Hospitals"),
            ("employment", "Office / employment clusters"), ("retail", "Retail / malls")]
    for spec in LOCALITIES:
        for cat, label in cats:
            infra.append({"locality": spec.slug, "category": cat,
                          "name": f"{label} (placeholder: verify with official source)", "status": "placeholder"})

    return {"localities": LOCALITIES, "projects": projects, "developers": DEVELOPERS,
            "transactions": sold, "listings": listings, "rentals": rentals, "infrastructure": infra}
