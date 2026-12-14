"""
ENGINE E: Investment attractiveness score and risk flags.

The score (0-100) is a transparent weighted checklist, not a black box:
  Rental yield ............ up to 25 points
  Base-case growth ........ up to 30 points
  Price vs. estimate ...... up to 20 points
  Valuation confidence .... up to 10 points
  Risk profile ............ up to 15 points
"""
from __future__ import annotations


def _clip(x: float) -> float:
    return max(0.0, min(1.0, x))


def risk_flags(subject: dict, gap_pct: float | None, confidence: str, profile: dict, volatility_pct: float) -> list[dict]:
    r = []
    if gap_pct is not None and gap_pct > 10:
        r.append({"level": "high", "title": "Asking price well above estimate",
                  "detail": f"Asking price is {gap_pct:.1f}% above the estimated value. Negotiate or seek justification."})
    elif gap_pct is not None and gap_pct > 5:
        r.append({"level": "medium", "title": "Asking price above estimate",
                  "detail": f"Asking price is {gap_pct:.1f}% above the estimate."})
    if confidence == "Low":
        r.append({"level": "medium", "title": "Low valuation confidence",
                  "detail": "Few comparable records or unusual property. Treat the estimate as a wide range."})
    age = subject.get("building_age") or 0
    if age > 30:
        r.append({"level": "high", "title": "Old structure",
                  "detail": "30+ year building: commission a structural audit and check redevelopment status."})
    elif age > 20:
        r.append({"level": "medium", "title": "Ageing building",
                  "detail": "20+ years old: check structural condition, repairs fund and society records."})
    t = subject["property_type"]
    if t == "Plot":
        r.append({"level": "medium", "title": "Land-specific checks",
                  "detail": "Verify land title, NA (non-agricultural) permission, TP scheme / zoning status with a lawyer."})
    if t == "Apartment" and age == 0:
        r.append({"level": "medium", "title": "New / under-construction project",
                  "detail": "Confirm the project's Gujarat RERA registration, approvals and possession timeline on the GujRERA portal."})
    if profile.get("supply_score", 0) >= 75:
        r.append({"level": "medium", "title": "High new supply in locality",
                  "detail": "Large upcoming supply can slow price growth and increase rental competition (synthetic indicator)."})
    if volatility_pct >= 4.5:
        r.append({"level": "medium", "title": "Volatile locality prices",
                  "detail": f"Historical annual volatility {volatility_pct:.1f}%: outcomes may vary widely."})
    tf, fl = subject.get("total_floors") or 0, subject.get("floor")
    if t == "Apartment" and tf > 1 and fl == tf:
        r.append({"level": "low", "title": "Top floor", "detail": "Check terrace waterproofing and heat insulation."})
    if (subject.get("parking") or 0) == 0 and t != "Plot":
        r.append({"level": "low", "title": "No covered parking", "detail": "May reduce resale appeal and rental demand."})
    r.append({"level": "info", "title": "Legal due diligence not performed",
              "detail": "PropIntel does not verify title, ownership or encumbrances. Use a qualified lawyer."})
    return r


def score(gross_yield_pct: float | None, base_cagr_pct: float, gap_pct: float | None,
          confidence_score: float, risks: list[dict]) -> dict:
    y = 25 * _clip(((gross_yield_pct or 0) - 1.5) / 3.0) if gross_yield_pct else 0
    g = 30 * _clip((base_cagr_pct - 2) / 8)
    p = 10.0 if gap_pct is None else 20 * _clip((10 - gap_pct) / 20)
    c = 10 * _clip(confidence_score / 100)
    highs = sum(1 for x in risks if x["level"] == "high")
    meds = sum(1 for x in risks if x["level"] == "medium")
    k = max(0.0, 15 - 5 * highs - 2.5 * meds)
    total = round(y + g + p + c + k)
    grade = "A" if total >= 75 else "B" if total >= 60 else "C" if total >= 45 else "D"
    label = {"A": "Strong", "B": "Good", "C": "Moderate", "D": "Weak"}[grade]
    return {"score": total, "grade": grade, "label": label,
            "breakdown": [
                {"component": "Rental yield", "points": round(y, 1), "max": 25},
                {"component": "Base-case growth", "points": round(g, 1), "max": 30},
                {"component": "Price vs estimate", "points": round(p, 1), "max": 20},
                {"component": "Valuation confidence", "points": round(c, 1), "max": 10},
                {"component": "Risk profile", "points": round(k, 1), "max": 15},
            ]}
