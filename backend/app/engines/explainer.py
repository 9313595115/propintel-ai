"""
ENGINE F: AI property assistant (LLM explanation engine).

GROUNDING RULE: the LLM never calculates or invents numbers. We do this:
  1. Gather facts from our own engines/database (valuation, comps, forecast,
     rent, locality statistics) into a JSON "context pack". Each fact carries a source tag.
  2. Send the context + the user's question to Claude with strict instructions:
     use ONLY these numbers, cite the source tags, state uncertainty, never claim
     legal verification.
  3. If no API key is configured (or the API fails), a rule-based assistant
     answers from the same context, so the demo always works.
"""
from __future__ import annotations

import json
import logging

import numpy as np
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import Locality, ValuationResult
from . import datastore, forecast

log = logging.getLogger("propintel.assistant")

SYSTEM_PROMPT = """You are PropIntel Assistant, a property-intelligence analyst for Ahmedabad, Gujarat, India.

You answer using ONLY the facts in the CONTEXT JSON provided with each question.
Rules:
- Never invent or compute new prices, rents, growth rates or statistics. Quote numbers exactly as they appear in CONTEXT. If a number isn't there, say the platform doesn't have it.
- Cite where each number comes from with the source tag in square brackets, e.g. [valuation#12], [locality:Shela], [forecast:Gota].
- All platform data in this prototype is SYNTHETIC demonstration data. Say so briefly when you give numbers.
- Valuations are indicative estimates, not statutory valuations. Forecasts are scenarios, not guarantees.
- Never claim that title, ownership, approvals or RERA status have been verified. Recommend a qualified lawyer and the official GujRERA portal for those.
- Don't give personalised investment advice; give analysis the user can weigh.
- Format amounts in Indian style (₹ lakh / ₹ crore). Keep answers under about 220 words, use short bullet points where helpful."""

DOCUMENT_CHECKLIST = [
    "Title deed / sale deed chain (ideally 30 years) and Index-II extracts",
    "Encumbrance certificate (no loans or charges on the property)",
    "7/12 and 8A land records (for land/plots and project land)",
    "Approved building plan and BU (Building Use) permission",
    "Gujarat RERA registration certificate (for projects registered under RERA)",
    "NA (non-agricultural) permission for the land, where applicable",
    "Society/association NOC and share certificate (resale flats)",
    "Latest property tax and maintenance receipts, no-dues certificate",
    "Allotment letter and builder-buyer agreement (new projects)",
    "Identity and PAN of the seller(s); power of attorney if anyone signs on their behalf",
]


def _inr(v: float | None) -> str:
    if v is None:
        return "n/a"
    if v >= 1e7:
        return f"₹{v/1e7:.2f} crore"
    if v >= 1e5:
        return f"₹{v/1e5:.1f} lakh"
    return f"₹{v:,.0f}"


# ---- Context building ----------------------------------------------------------------
def locality_facts(db: Session) -> list[dict]:
    data = datastore.load(db)
    txn, rentals, listings = data["txn"], data["rentals"], data["listings"]
    out = []
    cutoff = np.datetime64(datastore.AS_OF) - np.timedelta64(365, "D")
    for loc in db.scalars(select(Locality)):
        t = txn[(txn["locality_id"] == loc.id) & (txn["property_type"] == "Apartment") & (txn["date"] >= cutoff)]
        l = listings[(listings["locality_id"] == loc.id) & (listings["property_type"] == "Apartment")]
        r = rentals[(rentals["locality_id"] == loc.id) & (rentals["property_type"] == "Apartment") & (rentals["date"] >= cutoff)]
        fc = forecast.locality_forecast(data, loc.id, loc.profile or {})
        out.append({
            "source": f"locality:{loc.name}", "name": loc.name,
            "median_transaction_psf_12m": round(float(t["psf"].median())) if len(t) else None,
            "median_listing_psf": round(float(l["psf"].median())) if len(l) else None,
            "median_rent_per_sqft": round(float((r["rent"] / r["carpet_area"]).median()), 1) if len(r) else None,
            "historical_cagr_pct": fc["historical_cagr_pct"],
            "base_case_cagr_pct": fc["scenarios"]["base"]["cagr_pct"],
            "conservative_cagr_pct": fc["scenarios"]["conservative"]["cagr_pct"],
            "optimistic_cagr_pct": fc["scenarios"]["optimistic"]["cagr_pct"],
            "annual_volatility_pct": fc["annual_volatility_pct"],
            "supply_score": (loc.profile or {}).get("supply_score"),
            "data_label": "synthetic_demo",
        })
    return out


def valuation_facts(v: ValuationResult) -> dict:
    r = v.result
    p = r.get("property", {})
    return {
        "source": f"valuation#{v.id}",
        "property": {k: p.get(k) for k in ("property_type", "bhk", "carpet_area", "building_age", "floor",
                                            "total_floors", "furnishing", "condition", "locality_name")},
        "estimated_value": r["estimated_value"], "range_80pct": [r["min_value"], r["max_value"]],
        "price_per_sqft_carpet": r["price_per_sqft"], "asking_price": r["asking_price"],
        "asking_gap_pct": r["asking_gap_pct"], "pricing_verdict": r["pricing_verdict"],
        "confidence": f"{r['confidence_level']} ({r['confidence_score']}/100)", "method": r["method"],
        "model_components": r["model_components"], "top_factors": r["factors"][:5],
        "comparables": [{k: c[k] for k in ("locality", "bhk", "carpet_area", "sale_date", "sale_psf", "adjusted_psf",
                                            "similarity_pct")} for c in r["comparables"][:5]],
        "rental": {k: r["rental"].get(k) for k in ("monthly_rent", "monthly_rent_low", "monthly_rent_high",
                                                    "gross_yield_pct", "sample_size", "basis", "reason")},
        "forecast_scenarios": r["forecast"]["scenarios"],
        "forecast_confidence": r["forecast"]["confidence_level"],
        "investment_score": {k: r["investment_score"][k] for k in ("score", "grade", "label")},
        "risks": [f"{x['level']}: {x['title']}: {x['detail']}" for x in r["risks"]],
        "negotiation_anchors": r["negotiation"], "model_version": r["model_version"],
        "data_label": "synthetic_demo",
    }


def build_context(db: Session, valuation: ValuationResult | None, compare: list[ValuationResult]) -> dict:
    ctx = {"platform_note": "Prototype. All market data is SYNTHETIC demonstration data.",
           "localities": locality_facts(db), "document_checklist": DOCUMENT_CHECKLIST}
    if valuation:
        ctx["current_property"] = valuation_facts(valuation)
    if compare:
        ctx["comparison"] = [valuation_facts(v) for v in compare]
    return ctx


# ---- LLM call --------------------------------------------------------------------------
def _ask_claude(message: str, history: list[dict], ctx: dict) -> str | None:
    s = get_settings()
    if not s.llm_enabled:
        return None
    import anthropic

    client = anthropic.Anthropic(api_key=s.anthropic_api_key, timeout=60.0)
    msgs = [{"role": m["role"], "content": m["content"]} for m in history[-10:]]
    msgs.append({"role": "user",
                 "content": f"CONTEXT (platform data, JSON):\n{json.dumps(ctx, default=str)}\n\nQUESTION: {message}"})
    try:
        resp = client.beta.messages.create(
            model=s.anthropic_model,
            max_tokens=2000,
            system=SYSTEM_PROMPT,
            output_config={"effort": "low"},          # short grounded answers don't need deep reasoning
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",                       # re-run on a fallback model if a safety classifier declines
            messages=msgs,
        )
    except anthropic.AuthenticationError:
        log.error("Claude API key rejected. Using rule-based fallback.")
        return None
    except anthropic.RateLimitError:
        log.warning("Claude rate-limited. Using rule-based fallback.")
        return None
    except anthropic.APIStatusError as e:
        log.error("Claude API error %s: %s", e.status_code, e.message)
        return None
    except anthropic.APIConnectionError:
        log.error("Could not reach Claude API. Using rule-based fallback.")
        return None
    if resp.stop_reason == "refusal":
        return None
    text = "".join(b.text for b in resp.content if b.type == "text").strip()
    return text or None


# ---- Rule-based fallback -----------------------------------------------------------------
def _fallback(message: str, ctx: dict) -> str:
    q = message.lower()
    cur = ctx.get("current_property")
    locs = ctx["localities"]
    note = "\n\n_Based on synthetic demonstration data. Indicative only, not a statutory valuation._"

    def has(*words):
        return any(w in q for w in words)

    if has("document", "papers", "paperwork", "legal", "title", "rera"):
        items = "\n".join(f"- {d}" for d in DOCUMENT_CHECKLIST)
        return ("**Documents to request from the seller** (general checklist):\n" + items +
                "\n\nPropIntel does **not** verify title or approvals. Have a qualified property lawyer review these, "
                "and check project registration on the official GujRERA portal.")

    if ctx.get("comparison") and has("compare", "versus", " vs", "better", "which"):
        rows = ctx["comparison"]
        lines = [f"- **{(str(c['property']['bhk']) + ' BHK ') if c['property']['bhk'] else ''}{c['property']['property_type']}, {c['property']['locality_name']}** "
                 f"[{c['source']}]: est. {_inr(c['estimated_value'])}, ₹{c['price_per_sqft_carpet']:,}/sq ft, "
                 f"yield {c['rental'].get('gross_yield_pct') or 'n/a'}%, base growth "
                 f"{c['forecast_scenarios']['base']['cagr_pct']}%/yr, score {c['investment_score']['score']}/100"
                 for c in rows]
        best = max(rows, key=lambda c: c["investment_score"]["score"])
        return ("**Comparison**\n" + "\n".join(lines) +
                f"\n\nHighest platform score: **{best['property']['locality_name']}** "
                f"({best['investment_score']['score']}/100, {best['investment_score']['label']}). "
                "Scores weigh yield, growth scenarios, price vs estimate, confidence and risks." + note)

    if has("5-year", "5 year", "five year", "which locality", "best locality", "invest in which", "where should"):
        ranked = sorted(locs, key=lambda l: -l["base_case_cagr_pct"])
        lines = [f"- **{l['name']}** [{l['source']}]: base {l['base_case_cagr_pct']}%/yr "
                 f"(range {l['conservative_cagr_pct']}–{l['optimistic_cagr_pct']}%), volatility "
                 f"{l['annual_volatility_pct']}%, rent ₹{l['median_rent_per_sqft']}/sq ft/month"
                 for l in ranked]
        return ("**Locality outlook (5-year scenarios)**\n" + "\n".join(lines) +
                "\n\nHigher base growth often comes with higher volatility and new supply. Weigh both. "
                "These are scenarios, not guarantees." + note)

    if cur:
        r = cur
        parts = []
        if has("overpriced", "fair", "asking", "too expensive", "worth", "value"):
            if r["asking_price"]:
                parts.append(f"The estimated value is **{_inr(r['estimated_value'])}** (80% range "
                             f"{_inr(r['range_80pct'][0])} – {_inr(r['range_80pct'][1])}) [{r['source']}]. "
                             f"The asking price of {_inr(r['asking_price'])} is **{r['asking_gap_pct']:+.1f}%** "
                             f"versus the estimate: **{r['pricing_verdict']}**. Confidence: {r['confidence']}.")
            else:
                parts.append(f"Estimated value: **{_inr(r['estimated_value'])}** (range {_inr(r['range_80pct'][0])} – "
                             f"{_inr(r['range_80pct'][1])}) [{r['source']}]. Add the asking price to compare.")
        if has("offer", "negotiat", "bid"):
            n = r["negotiation_anchors"]
            parts.append(f"**Negotiation anchors** from the estimate [{r['source']}]:\n- Opening offer: **{_inr(n['opening_offer'])}**\n"
                         f"- Target: **{_inr(n['target_price'])}**\n- Reconsider above: **{_inr(n['walk_away_above'])}** (top of range)\n\n"
                         "Use comparable sales as evidence in negotiation. Not financial advice.")
        if has("how was", "valued", "method", "explain", "why"):
            f = "\n".join(f"- {x['factor']}: {x['impact_pct']:+.1f}%" for x in r["top_factors"]) or "- (no major adjustments)"
            mc = r["model_components"]
            parts.append(f"**How this was valued** [{r['source']}]\n- Method: {r['method']}\n"
                         f"- ML model: ₹{mc['ml_model_psf']:,}/sq ft (XGBoost ₹{mc['xgboost_psf']:,}, hedonic baseline "
                         f"₹{mc['hedonic_baseline_psf']:,}); comparables: "
                         f"{'₹' + format(mc['comparables_psf'], ',') + '/sq ft' if mc['comparables_psf'] else 'n/a'}\n"
                         f"- Key attribute effects vs a typical property:\n{f}\n- Confidence: {r['confidence']}")
        if has("risk", "concern", "problem", "issue"):
            parts.append(f"**Risks to investigate** [{r['source']}]\n" + "\n".join(f"- {x}" for x in r["risks"]))
        if has("rent", "rental", "yield", "income"):
            rt = r["rental"]
            if not rt.get("monthly_rent"):
                parts.append(f"Rental estimate not available: {rt.get('reason')}")
            else:
                parts.append(f"Expected rent: **₹{rt['monthly_rent']:,.0f}/month** (typical range ₹{rt['monthly_rent_low']:,.0f}–"
                             f"₹{rt['monthly_rent_high']:,.0f}) [{r['source']}], a gross yield of **{rt['gross_yield_pct']}%**. "
                             f"Based on {rt['sample_size']} rental records ({rt['basis']}).")
        if has("future", "forecast", "appreciat", "grow", "years"):
            sc = r["forecast_scenarios"]
            lines = [f"- {k.title()}: {v['cagr_pct']}%/yr → 5 yrs ≈ {_inr(v['values']['5'])}" for k, v in sc.items()]
            parts.append(f"**Locality-level scenarios applied to this property** [{r['source']}]\n" + "\n".join(lines) +
                         f"\n\nForecast confidence: {r['forecast_confidence']}. Scenarios, not guarantees.")
        if parts:
            return "\n\n".join(parts) + note
        return (f"For this property [{r['source']}]: estimated **{_inr(r['estimated_value'])}**, "
                f"₹{r['price_per_sqft_carpet']:,}/sq ft (carpet), confidence {r['confidence']}, investment score "
                f"{r['investment_score']['score']}/100 ({r['investment_score']['label']}). Ask me whether it's overpriced, "
                "what to offer, rental income, risks, future scenarios or documents to request." + note)

    for l in locs:
        if l["name"].lower() in q:
            return (f"**{l['name']}** [{l['source']}]: median transaction ₹{l['median_transaction_psf_12m']:,}/sq ft "
                    f"(12 m), median asking ₹{l['median_listing_psf']:,}/sq ft. Asking prices run above transactions, "
                    f"so don't treat listings as values. Rent ≈ ₹{l['median_rent_per_sqft']}/sq ft/month; base scenario "
                    f"{l['base_case_cagr_pct']}%/yr." + note)
    return ("I can explain valuations, pricing, rent, risks, future scenarios and locality comparisons using platform data. "
            "Select a property valuation in the panel for property-specific answers, or ask e.g. *“Which locality is better "
            "for a 5-year investment?”* or *“What documents should I ask the seller for?”*")


def answer(db: Session, message: str, history: list[dict], valuation: ValuationResult | None,
           compare: list[ValuationResult]) -> dict:
    ctx = build_context(db, valuation, compare)
    text = _ask_claude(message, history, ctx)
    engine = "claude" if text else "rule-based"
    if not text:
        text = _fallback(message, ctx)
    sources = [l["source"] for l in ctx["localities"]]
    if valuation:
        sources.insert(0, f"valuation#{valuation.id}")
    return {"answer": text, "engine": engine, "sources": sources, "data_label": "synthetic_demo"}
