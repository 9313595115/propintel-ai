"""
MODULE G: PDF property report (ReportLab).

Layout: header band → summary → property details → valuation & comparables →
price history chart → future scenarios chart → rental & investment → risks →
assumptions, data sources, disclaimer.
Amounts use "Rs." because the built-in PDF fonts lack the ₹ glyph.
"""
from __future__ import annotations

from datetime import datetime
from pathlib import Path

from reportlab.graphics.charts.legends import Legend
from reportlab.graphics.charts.lineplots import LinePlot
from reportlab.graphics.shapes import Drawing, String
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle,
)

from ..engines import investment

INK = colors.HexColor("#0B1F33")
TEAL = colors.HexColor("#0E7C6B")
AMBER = colors.HexColor("#B7791F")
MUTED = colors.HexColor("#5B6B7B")
LINE = colors.HexColor("#DDE3EA")
SOFT = colors.HexColor("#F3F6F9")
WARN_BG = colors.HexColor("#FFF6E5")

ss = getSampleStyleSheet()
H1 = ParagraphStyle("H1", parent=ss["Heading1"], fontName="Helvetica-Bold", fontSize=18, textColor=INK, spaceAfter=4)
H2 = ParagraphStyle("H2", parent=ss["Heading2"], fontName="Helvetica-Bold", fontSize=12.5, textColor=INK,
                    spaceBefore=10, spaceAfter=6)
BODY = ParagraphStyle("B", parent=ss["BodyText"], fontName="Helvetica", fontSize=9, leading=12.5, textColor=INK)
SMALL = ParagraphStyle("S", parent=BODY, fontSize=7.5, leading=10, textColor=MUTED)
WARN = ParagraphStyle("W", parent=BODY, fontSize=8.5, backColor=WARN_BG, borderPadding=6, textColor=colors.HexColor("#7A4B00"))


def rs(v) -> str:
    if v is None:
        return "n/a"
    v = float(v)
    if abs(v) >= 1e7:
        return f"Rs. {v/1e7:.2f} Cr"
    if abs(v) >= 1e5:
        return f"Rs. {v/1e5:.1f} L"
    return f"Rs. {v:,.0f}"


def _table(rows, widths, header=True):
    t = Table(rows, colWidths=widths, hAlign="LEFT")
    style = [("FONT", (0, 0), (-1, -1), "Helvetica", 8.5), ("TEXTCOLOR", (0, 0), (-1, -1), INK),
             ("LINEBELOW", (0, 0), (-1, -1), 0.4, LINE), ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
             ("TOPPADDING", (0, 0), (-1, -1), 3.5), ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5)]
    if header:
        style += [("FONT", (0, 0), (-1, 0), "Helvetica-Bold", 8), ("BACKGROUND", (0, 0), (-1, 0), SOFT),
                  ("TEXTCOLOR", (0, 0), (-1, 0), MUTED)]
    t.setStyle(TableStyle(style))
    return t


def _line_chart(series: list[tuple[str, list[tuple[float, float]], colors.Color]], title: str, ylabel: str,
                w=170 * mm, h=62 * mm) -> Drawing:
    d = Drawing(w, h)
    lp = LinePlot()
    lp.x, lp.y, lp.width, lp.height = 40, 22, w - 60, h - 45
    lp.data = [s[1] for s in series]
    for i, (_, _, c) in enumerate(series):
        lp.lines[i].strokeColor = c
        lp.lines[i].strokeWidth = 1.6
    lp.xValueAxis.labels.fontSize = lp.yValueAxis.labels.fontSize = 7
    lp.yValueAxis.labels.fontName = lp.xValueAxis.labels.fontName = "Helvetica"
    lp.xValueAxis.strokeColor = lp.yValueAxis.strokeColor = LINE
    lp.yValueAxis.gridStrokeColor = LINE
    lp.yValueAxis.visibleGrid = True
    d.add(lp)
    d.add(String(40, h - 12, title, fontName="Helvetica-Bold", fontSize=9, fillColor=INK))
    d.add(String(w - 150, h - 12, ylabel, fontName="Helvetica", fontSize=7, fillColor=MUTED))
    if len(series) > 1:
        lg = Legend()
        lg.x, lg.y = 45, h - 22
        lg.fontSize = 7
        lg.columnMaximum = 1
        lg.deltax = 70
        lg.alignment = "right"
        lg.colorNamePairs = [(c, n) for n, _, c in series]
        lg.dx = lg.dy = 6
        d.add(lg)
    return d


def _footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 7)
    canvas.setFillColor(MUTED)
    canvas.drawString(15 * mm, 10 * mm, "PropIntel AI · Prototype report · SYNTHETIC DEMONSTRATION DATA · Not a statutory valuation")
    canvas.drawRightString(195 * mm, 10 * mm, f"Page {doc.page}")
    canvas.setFillColor(INK)
    canvas.rect(0, 287 * mm, 210 * mm, 10 * mm, fill=1, stroke=0)
    canvas.setFillColor(colors.white)
    canvas.setFont("Helvetica-Bold", 9)
    canvas.drawString(15 * mm, 290.5 * mm, "PropIntel AI")
    canvas.setFont("Helvetica", 8)
    canvas.drawRightString(195 * mm, 290.5 * mm, "Property Intelligence Report")
    canvas.restoreState()


def build(path: Path, valuation_id: int, r: dict, history: list[dict], user_name: str) -> Path:
    p = r["property"]
    doc = SimpleDocTemplate(str(path), pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm,
                            topMargin=18 * mm, bottomMargin=16 * mm, title="PropIntel AI Property Report")
    el = []
    title = f"{(str(p['bhk']) + ' BHK ') if p.get('bhk') else ''}{p['property_type']}, {p['locality_name']}, Ahmedabad"
    el.append(Paragraph(title, H1))
    el.append(Paragraph(f"Report #{valuation_id} · Generated {datetime.now():%d %b %Y, %H:%M} · Prepared for {user_name} · "
                        f"Model {r['model_version']} · Data as of {r['data_as_of']}", SMALL))
    el.append(Spacer(1, 6))
    el.append(Paragraph("<b>DEMONSTRATION ESTIMATE.</b> This report uses synthetic sample data, not real Ahmedabad "
                        "market transactions. Valuations are indicative estimates, not statutory valuations. "
                        "Forecasts are scenarios, not guarantees. Title and legal status have not been verified.", WARN))
    el.append(Spacer(1, 8))

    # Summary tiles
    sc = r["investment_score"]
    tiles = [["Estimated value", "80% range", "Rs./sq ft (carpet)", "Confidence", "Investment score"],
             [rs(r["estimated_value"]), f"{rs(r['min_value'])} – {rs(r['max_value'])}", f"{r['price_per_sqft']:,}",
              f"{r['confidence_level']} ({r['confidence_score']})", f"{sc['score']}/100 · {sc['label']}"]]
    t = Table(tiles, colWidths=[36 * mm] * 5)
    t.setStyle(TableStyle([("FONT", (0, 0), (-1, 0), "Helvetica", 7), ("TEXTCOLOR", (0, 0), (-1, 0), MUTED),
                           ("FONT", (0, 1), (-1, 1), "Helvetica-Bold", 10), ("TEXTCOLOR", (0, 1), (-1, 1), INK),
                           ("BACKGROUND", (0, 0), (-1, -1), SOFT), ("BOX", (0, 0), (-1, -1), 0.5, LINE),
                           ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.white), ("TOPPADDING", (0, 0), (-1, -1), 5),
                           ("BOTTOMPADDING", (0, 0), (-1, -1), 6)]))
    el.append(t)
    if r.get("asking_price"):
        el.append(Spacer(1, 5))
        el.append(Paragraph(f"Asking price <b>{rs(r['asking_price'])}</b> is <b>{r['asking_gap_pct']:+.1f}%</b> vs. the "
                            f"estimate: <b>{r['pricing_verdict']}</b>.", BODY))

    el.append(Paragraph("1. Property details", H2))
    det = [["Attribute", "Value", "Attribute", "Value"],
           ["Property type", p["property_type"], "BHK", p.get("bhk") or "–"],
           ["Locality", p["locality_name"], "City", p.get("city", "Ahmedabad")],
           ["Carpet area", f"{p['carpet_area']:,.0f} sq ft", "Built-up / Super built-up",
            f"{p.get('built_up_area') or '–'} / {p.get('super_built_up_area') or '–'}"],
           ["Building age", f"{p.get('building_age', 0)} yrs", "Floor", f"{p.get('floor') if p.get('floor') is not None else '–'} of {p.get('total_floors') or '–'}"],
           ["Furnishing", p.get("furnishing"), "Condition", p.get("condition")],
           ["Parking", p.get("parking"), "Amenities", Paragraph(", ".join(p.get("amenities") or []) or "–", SMALL)],
           ["Project", p.get("project_name") or "–", "Property ID", p["id"]]]
    el.append(_table(det, [35 * mm, 50 * mm, 40 * mm, 55 * mm]))

    el.append(Paragraph("2. Valuation & comparable sales", H2))
    mc = r["model_components"]
    el.append(Paragraph(f"Method: {r['method']}. ML model {mc['ml_model_psf']:,} Rs./sq ft (XGBoost {mc['xgboost_psf']:,}; "
                        f"transparent hedonic baseline {mc['hedonic_baseline_psf']:,}); comparable-sales indication "
                        f"{mc['comparables_psf'] or 'n/a'} Rs./sq ft. Range is an 80% prediction interval calibrated on "
                        f"hold-out errors.", BODY))
    el.append(Spacer(1, 4))
    rows = [["Locality", "BHK", "Area", "Age", "Sold", "Sale Rs./sqft", "Time adj.", "Attr. adj.", "Adjusted", "Match"]]
    for c in r["comparables"]:
        rows.append([c["locality"], c["bhk"] or "–", f"{c['carpet_area']:,.0f}", c["building_age"], c["sale_date"],
                     f"{c['sale_psf']:,}", f"{c['time_adjustment_pct']:+.1f}%", f"{c['attribute_adjustment_pct']:+.1f}%",
                     f"{c['adjusted_psf']:,}", f"{c['similarity_pct']}%"])
    el.append(_table(rows, [24 * mm, 10 * mm, 14 * mm, 10 * mm, 20 * mm, 20 * mm, 17 * mm, 17 * mm, 18 * mm, 14 * mm]))
    if r["factors"]:
        el.append(Spacer(1, 4))
        el.append(Paragraph("Key value drivers vs. a typical property: " + "; ".join(
            f"{f['factor']} {f['impact_pct']:+.1f}%" for f in r["factors"][:6]), SMALL))

    if history:
        el.append(Paragraph("3. Locality price history (median Rs./sq ft, apartments)", H2))
        pts = [(i / 4 + 2019, h["psf"]) for i, h in enumerate(history)]
        el.append(_line_chart([("Median Rs./sq ft", pts, TEAL)], f"{p['locality_name']}: quarterly median (synthetic)", "Rs. per sq ft"))

    fc = r["forecast"]
    el.append(KeepTogether([
        Paragraph("4. Future value scenarios (1 / 3 / 5 years)", H2),
        _line_chart([("Conservative", [(x["year"], x["conservative"] / 1e5) for x in fc["path"]], AMBER),
                     ("Base", [(x["year"], x["base"] / 1e5) for x in fc["path"]], TEAL),
                     ("Optimistic", [(x["year"], x["optimistic"] / 1e5) for x in fc["path"]], colors.HexColor("#2B6CB0"))],
                    "Projected value by scenario", "Rs. lakh"),
        _table([["Scenario", "Growth / yr", "1 year", "3 years", "5 years"]] +
               [[k.title(), f"{v['cagr_pct']}%", rs(v["values"]["1"]), rs(v["values"]["3"]), rs(v["values"]["5"])]
                for k, v in fc["scenarios"].items()], [35 * mm, 25 * mm, 38 * mm, 38 * mm, 38 * mm]),
        Spacer(1, 3),
        Paragraph("Drivers: " + "; ".join(f"{d['driver']} {d['value_pp']:+.2f} pp" for d in fc["drivers"]) +
                  f". Forecast confidence: {fc['confidence_level']}.", SMALL),
    ]))

    el.append(Paragraph("5. Rental & investment analysis", H2))
    rent = r["rental"]
    if rent.get("available"):
        el.append(Paragraph(f"Estimated rent <b>Rs. {rent['monthly_rent']:,.0f}/month</b> (range Rs. {rent['monthly_rent_low']:,.0f}"
                            f"–{rent['monthly_rent_high']:,.0f}); gross yield <b>{rent['gross_yield_pct']}%</b>. "
                            f"Basis: {rent['sample_size']} records, {rent['basis']}.", BODY))
    else:
        el.append(Paragraph(f"Rental estimate not available: {rent.get('reason')}", BODY))
    price = r.get("asking_price") or r["estimated_value"]
    inv = investment.calculate(investment.InvestmentInputs(
        property_price=price, carpet_area=p["carpet_area"], monthly_rent=rent.get("monthly_rent") or 0,
        appreciation_pct=fc["scenarios"]["base"]["cagr_pct"]))
    el.append(Spacer(1, 4))
    el.append(_table([
        ["Item (default assumptions)", "Value", "Item", "Value"],
        ["Purchase price used", rs(price), "Down payment (20%)", rs(inv["upfront"]["down_payment"])],
        ["Stamp duty (4.9%) + registration (1%)", rs(inv["upfront"]["stamp_duty"] + inv["upfront"]["registration"]),
         "Monthly EMI (8.5%, 20 yrs)", rs(inv["loan"]["monthly_emi"])],
        ["Net yield", f"{inv['rental']['net_yield_pct']}%", "5-yr resale (base)", rs(inv["exit"]["resale_value"])],
        ["Gross ROI (5 yrs)", f"{inv['returns']['gross_roi_pct']}%", "Annualised IRR (levered)",
         f"{inv['returns']['annualised_irr_pct']}%" if inv["returns"]["annualised_irr_pct"] is not None else "n/a"],
    ], [55 * mm, 35 * mm, 50 * mm, 40 * mm]))

    el.append(Paragraph("6. Risks to investigate", H2))
    el.append(_table([["Level", "Risk", "Detail"]] +
                     [[x["level"].upper(), Paragraph(x["title"], BODY), Paragraph(x["detail"], SMALL)] for x in r["risks"]],
                     [16 * mm, 45 * mm, 119 * mm]))

    el.append(Paragraph("7. Assumptions, data sources & disclaimer", H2))
    for line in [
        "Data source: Synthetic Demo Dataset v1, generated for demonstration (price_type = synthetic_demo). No real "
        "registry, Jantri, RERA or listing data is used in this prototype.",
        "Valuation: trained on synthetic transaction prices only (asking prices excluded). Accuracy metrics refer to "
        "synthetic hold-out data and do not represent real-world accuracy.",
        "Forecasts: locality-level trend + scenario model; individual-property forecasts are not produced.",
        "Investment: stamp duty/registration rates are common defaults. Verify with the Gujarat Revenue Department. "
        "Taxes are excluded.",
        "This report is not a statutory or bank valuation, not legal advice and not investment advice. PropIntel has not "
        "verified ownership, title, encumbrances, approvals or RERA registration.",
    ]:
        el.append(Paragraph("• " + line, SMALL))
    doc.build(el, onFirstPage=_footer, onLaterPages=_footer)
    return path
