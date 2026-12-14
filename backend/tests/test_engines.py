"""Unit tests for the pure calculation engines (no database needed)."""
import pytest

from app.engines import investment, scoring
from app.schemas import PropertyIn


def test_emi_matches_standard_formula():
    # ₹50 lakh at 8.5% for 20 years: widely published EMI ≈ ₹43,391
    assert investment.emi(5_000_000, 8.5, 20) == pytest.approx(43391, abs=2)


def test_emi_zero_interest():
    assert investment.emi(1_200_000, 0, 10) == pytest.approx(10_000)


def test_outstanding_is_zero_at_end_of_tenure():
    assert investment.outstanding(5_000_000, 8.5, 20, 240) == pytest.approx(0, abs=1)


def test_investment_upfront_costs():
    r = investment.calculate(investment.InvestmentInputs(property_price=10_000_000, monthly_rent=25_000))
    up = r["upfront"]
    assert up["down_payment"] == 2_000_000
    assert up["stamp_duty"] == 490_000          # 4.9%
    assert up["registration"] == 100_000        # 1%
    assert r["rental"]["gross_yield_pct"] == 3.0
    assert len(r["yearly"]) == 5
    assert r["buy_vs_rent"]["better_option"] in ("Buy", "Rent and invest")


def test_score_bounds_and_risk_penalty():
    risks = scoring.risk_flags({"property_type": "Apartment", "building_age": 35, "parking": 0, "floor": 3,
                                "total_floors": 4}, gap_pct=15, confidence="Low", profile={"supply_score": 80},
                               volatility_pct=5)
    assert any(r["level"] == "high" for r in risks)
    assert any("title" in r["title"].lower() or "legal" in r["title"].lower() for r in risks)
    s = scoring.score(3.0, 6.0, 15, 40, risks)
    assert 0 <= s["score"] <= 100
    good = scoring.score(4.5, 10.0, -10, 90, [])
    assert good["score"] > s["score"] and good["grade"] == "A"


def test_property_validation_rejects_bad_input():
    with pytest.raises(ValueError):
        PropertyIn(locality_id=1, property_type="Apartment", carpet_area=800)            # BHK missing
    with pytest.raises(ValueError):
        PropertyIn(locality_id=1, property_type="Apartment", bhk=2, carpet_area=800, floor=12, total_floors=10)
    with pytest.raises(ValueError):
        PropertyIn(locality_id=1, property_type="Apartment", bhk=2, carpet_area=800, super_built_up_area=500)
    with pytest.raises(ValueError):
        PropertyIn(locality_id=1, property_type="Villa", bhk=3, carpet_area=2000, amenities=["Helipad"])
    plot = PropertyIn(locality_id=1, property_type="Plot", carpet_area=2000, floor=3, total_floors=5)
    assert plot.floor is None and plot.bhk is None


def test_irr_matches_hand_calculation():
    # Pay ₹100 today, get ₹110 in a year: 10% a year (returned as a fraction, 0.10).
    assert investment._irr([-100, 110]) == pytest.approx(0.10, abs=1e-4)
    # Pay ₹100, get ₹0 then ₹121: also 10% a year.
    assert investment._irr([-100, 0, 121]) == pytest.approx(0.10, abs=1e-4)
