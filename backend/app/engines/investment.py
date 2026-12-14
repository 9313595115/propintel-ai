"""
ENGINE (calculator): Investment maths. Pure functions, no database, no AI.

Every number comes from a formula you can check by hand. Defaults are common
assumptions only. The user can edit all of them.

Gujarat note: stamp duty is commonly cited as 4.9% and registration as 1% of the
higher of transaction value or Jantri value, with concessions in some cases
(e.g. registration-fee waivers for women buyers). VERIFY current rates with the
Gujarat Revenue Department before relying on them.
"""
from __future__ import annotations

from pydantic import ConfigDict, BaseModel, Field


class InvestmentInputs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    property_price: float = Field(gt=0, le=5e9)
    carpet_area: float = Field(default=1000, gt=0)
    down_payment_pct: float = Field(default=20, ge=0, le=100)
    loan_interest_pct: float = Field(default=8.5, ge=0, le=30)
    loan_tenure_years: int = Field(default=20, ge=1, le=35)
    stamp_duty_pct: float = Field(default=4.9, ge=0, le=15)
    registration_pct: float = Field(default=1.0, ge=0, le=5)
    other_upfront_pct: float = Field(default=1.0, ge=0, le=10, description="legal, brokerage, misc")
    monthly_rent: float = Field(default=0, ge=0)
    rent_growth_pct: float = Field(default=5, ge=-10, le=30)
    vacancy_months_per_year: float = Field(default=1, ge=0, le=12)
    maintenance_per_sqft_month: float = Field(default=3, ge=0, le=100)
    property_tax_annual: float = Field(default=6000, ge=0)
    appreciation_pct: float = Field(default=5, ge=-20, le=40)
    holding_years: int = Field(default=5, ge=1, le=30)
    selling_cost_pct: float = Field(default=2, ge=0, le=10)
    alt_investment_return_pct: float = Field(default=7, ge=0, le=30, description="return on money if you rent instead")
    rent_if_not_buying: float = Field(default=0, ge=0, description="rent you'd pay to live in a similar home")


def emi(principal: float, annual_rate_pct: float, years: int) -> float:
    """Standard EMI formula: P × r × (1+r)^n / ((1+r)^n − 1), r = monthly rate."""
    n = years * 12
    r = annual_rate_pct / 12 / 100
    if principal <= 0:
        return 0.0
    if r == 0:
        return principal / n
    return principal * r * (1 + r) ** n / ((1 + r) ** n - 1)


def outstanding(principal: float, annual_rate_pct: float, years: int, months_paid: int) -> float:
    r = annual_rate_pct / 12 / 100
    e = emi(principal, annual_rate_pct, years)
    if r == 0:
        return max(principal - e * months_paid, 0)
    return max(principal * (1 + r) ** months_paid - e * ((1 + r) ** months_paid - 1) / r, 0)


def _irr(cashflows: list[float]) -> float | None:
    """Annual internal rate of return by bisection (no extra library needed)."""
    def npv(rate):
        return sum(cf / (1 + rate) ** i for i, cf in enumerate(cashflows))
    lo, hi = -0.99, 1.0
    if npv(lo) * npv(hi) > 0:
        return None
    for _ in range(200):
        mid = (lo + hi) / 2
        if npv(lo) * npv(mid) <= 0:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


def calculate(i: InvestmentInputs) -> dict:
    P = i.property_price
    down = P * i.down_payment_pct / 100
    loan = P - down
    stamp = P * i.stamp_duty_pct / 100
    reg = P * i.registration_pct / 100
    other = P * i.other_upfront_pct / 100
    upfront_cash = down + stamp + reg + other
    m_emi = emi(loan, i.loan_interest_pct, i.loan_tenure_years)
    maint_annual = i.maintenance_per_sqft_month * i.carpet_area * 12
    months_held = min(i.holding_years, i.loan_tenure_years) * 12

    yearly, cash = [], [-upfront_cash]
    total_rent = total_emi = total_costs = 0.0
    rent = i.monthly_rent
    alt_rent = i.rent_if_not_buying or i.monthly_rent
    renter_portfolio = upfront_cash   # renter invests what the buyer spent upfront
    for y in range(1, i.holding_years + 1):
        occupied = max(12 - i.vacancy_months_per_year, 0)
        rent_income = rent * occupied
        emi_paid = m_emi * 12 if y <= i.loan_tenure_years else 0.0
        costs = maint_annual + i.property_tax_annual
        net = rent_income - emi_paid - costs
        total_rent += rent_income
        total_emi += emi_paid
        total_costs += costs
        value = P * (1 + i.appreciation_pct / 100) ** y
        loan_left = outstanding(loan, i.loan_interest_pct, i.loan_tenure_years, min(y * 12, i.loan_tenure_years * 12))
        # Buy-vs-rent (owner-occupier view): the buyer pays EMI + costs; the renter pays rent and
        # invests the difference at the alternative return.
        owner_outflow = emi_paid + costs
        renter_outflow = alt_rent * 12
        renter_portfolio = renter_portfolio * (1 + i.alt_investment_return_pct / 100) + (owner_outflow - renter_outflow)
        yearly.append({
            "year": y, "property_value": round(value), "loan_outstanding": round(loan_left),
            "equity": round(value - loan_left), "rent_income": round(rent_income), "emi_paid": round(emi_paid),
            "ownership_costs": round(costs), "net_cash_flow": round(net),
            "buyer_net_worth": round(value * (1 - i.selling_cost_pct / 100) - loan_left),
            "renter_net_worth": round(renter_portfolio),
        })
        cash.append(net)
        rent *= 1 + i.rent_growth_pct / 100
        alt_rent *= 1 + i.rent_growth_pct / 100

    resale = P * (1 + i.appreciation_pct / 100) ** i.holding_years
    sell_cost = resale * i.selling_cost_pct / 100
    loan_left = outstanding(loan, i.loan_interest_pct, i.loan_tenure_years, months_held)
    exit_equity = resale - sell_cost - loan_left
    cash[-1] += exit_equity
    total_invested = upfront_cash + max(total_emi + total_costs - total_rent, 0)
    net_profit = sum(cash)
    interest_paid = total_emi - (loan - loan_left)
    gross_yield = i.monthly_rent * 12 / P * 100
    net_yield = (i.monthly_rent * max(12 - i.vacancy_months_per_year, 0) - maint_annual - i.property_tax_annual) / P * 100
    irr = _irr(cash)
    last = yearly[-1]
    return {
        "upfront": {"down_payment": round(down), "loan_amount": round(loan), "stamp_duty": round(stamp),
                    "registration": round(reg), "other_costs": round(other), "total_upfront_cash": round(upfront_cash)},
        "loan": {"monthly_emi": round(m_emi), "total_emi_paid_in_holding": round(total_emi),
                 "interest_paid_in_holding": round(interest_paid), "outstanding_at_exit": round(loan_left)},
        "rental": {"monthly_rent": round(i.monthly_rent), "annual_rent_year1": round(i.monthly_rent * 12),
                   "gross_yield_pct": round(gross_yield, 2), "net_yield_pct": round(net_yield, 2),
                   "monthly_cash_flow_year1": round(yearly[0]["net_cash_flow"] / 12)},
        "ownership": {"maintenance_annual": round(maint_annual), "property_tax_annual": round(i.property_tax_annual),
                      "total_ownership_costs_in_holding": round(total_costs)},
        "exit": {"resale_value": round(resale), "selling_costs": round(sell_cost), "net_equity_at_exit": round(exit_equity),
                 "capital_appreciation": round(resale - P)},
        "returns": {
            "gross_roi_pct": round(((resale - P) + total_rent) / P * 100, 2),
            "net_profit": round(net_profit),
            "net_roi_pct": round(net_profit / total_invested * 100, 2) if total_invested else None,
            "annualised_irr_pct": round(irr * 100, 2) if irr is not None else None,
            "total_cash_invested": round(total_invested),
        },
        "buy_vs_rent": {
            "buyer_net_worth": last["buyer_net_worth"], "renter_net_worth": last["renter_net_worth"],
            "better_option": "Buy" if last["buyer_net_worth"] >= last["renter_net_worth"] else "Rent and invest",
            "difference": abs(last["buyer_net_worth"] - last["renter_net_worth"]),
            "note": "Simplified: ignores income-tax benefits, rent deposits and transaction timing.",
        },
        "yearly": yearly,
        "formulas": {
            "EMI": "P × r × (1+r)^n ÷ ((1+r)^n − 1), r = annual rate ÷ 12, n = months",
            "Gross yield": "annual rent ÷ property price",
            "Net yield": "(rent × occupied months − maintenance − property tax) ÷ price",
            "Gross ROI": "(resale value − price + total rent) ÷ price",
            "Net ROI": "net profit ÷ total cash you put in",
            "Resale value": "price × (1 + appreciation)^years",
        },
        "inputs": i.model_dump(),
        "disclaimer": "Illustrative calculation. Excludes income tax and GST effects. Verify stamp duty and registration with official sources.",
    }
