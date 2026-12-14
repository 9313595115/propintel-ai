"""End-to-end API tests: the main user journey, plan gating, admin RBAC, imports, DPDP rights."""
import pytest


SAMPLE = {"locality_id": 1, "property_type": "Apartment", "bhk": 3, "carpet_area": 1100, "building_age": 5,
          "floor": 6, "total_floors": 12, "furnishing": "Semi-Furnished", "parking": 1, "condition": "Good",
          "amenities": ["Lift", "Security", "Gym"], "asking_price": 15_000_000}


def test_health(client):
    assert client.get("/api/health").json()["status"] == "ok"


def test_seed_integrity_everything_labelled_synthetic(client, admin):
    ov = client.get("/api/admin/overview", headers=admin).json()
    assert set(ov["price_types"]) == {"synthetic_demo"}      # no unlabelled price observations
    assert ov["transactions"] > 1000 and ov["localities"] == 5


def test_register_requires_consent(client):
    r = client.post("/api/auth/register", json={"email": "a@example.com", "password": "abc12345",
                                                 "full_name": "Test", "consent": False})
    assert r.status_code == 422


def test_full_user_journey(client, investor):
    # 1. valuation
    r = client.post("/api/valuations", json=SAMPLE, headers=investor)
    assert r.status_code == 200, r.text
    v = r.json()
    assert v["min_value"] < v["estimated_value"] < v["max_value"]
    assert v["data_label"] == "synthetic_demo" and "DEMONSTRATION" in v["disclaimer"]
    assert v["confidence_level"] in ("High", "Medium", "Low")
    assert len(v["comparables"]) >= 3
    assert v["asking_gap_pct"] is not None
    vid = v["id"]
    # 2. forecast with an edited assumption
    f = client.post("/api/forecasts", json={"valuation_id": vid, "interest_rate_change_pp": 1}, headers=investor).json()
    s = f["scenarios"]
    assert s["conservative"]["cagr_pct"] < s["base"]["cagr_pct"] < s["optimistic"]["cagr_pct"]
    assert any("Interest" in d["driver"] for d in f["drivers"])
    # 3. investment
    d = client.get(f"/api/investment/defaults?valuation_id={vid}", headers=investor).json()
    inv = client.post("/api/investment/calculate", json=d, headers=investor).json()
    assert inv["loan"]["monthly_emi"] > 0
    # 4. compare with a demo valuation
    others = client.get("/api/valuations", headers=investor).json()
    other = next(o["id"] for o in others if o["id"] != vid)
    c = client.post("/api/compare", json={"valuation_ids": [vid, other]}, headers=investor).json()
    assert len(c["rows"]) == 2 and c["explanation"]
    # 5. assistant (rule-based in tests) must use platform numbers
    a = client.post("/api/assistant/chat", json={"message": "Is this property overpriced?", "valuation_id": vid},
                    headers=investor).json()
    assert a["engine"] == "rule-based" and f"valuation#{vid}" in a["answer"]
    two = client.post("/api/assistant/chat", json={"message": "Is it overpriced and what should I offer?", "valuation_id": vid},
                      headers=investor).json()["answer"]
    assert "Negotiation anchors" in two and "asking price" in two.lower()
    # 6. save + PDF report
    assert client.post("/api/saved", json={"valuation_id": vid}, headers=investor).status_code == 200
    rep = client.post("/api/reports", json={"valuation_id": vid}, headers=investor).json()
    pdf = client.get(f"/api/reports/{rep['id']}/download", headers=investor)
    assert pdf.status_code == 200 and pdf.content[:4] == b"%PDF"


def test_users_cannot_see_others_valuations(client, investor, free):
    vid = client.get("/api/valuations", headers=investor).json()[0]["id"]
    assert client.get(f"/api/valuations/{vid}", headers=free).status_code == 404


def test_free_plan_gating(client, free):
    assert client.post("/api/forecasts", json={"locality_id": 1}, headers=free).status_code == 402
    for _ in range(3):
        assert client.post("/api/valuations", json=SAMPLE, headers=free).status_code == 200
    assert client.post("/api/valuations", json=SAMPLE, headers=free).status_code == 402   # quota of 3/month


def test_admin_rbac(client, investor, admin):
    assert client.get("/api/admin/users", headers=investor).status_code == 403
    assert client.get("/api/admin/users").status_code == 401
    assert client.get("/api/admin/users", headers=admin).status_code == 200
    m = client.get("/api/admin/models", headers=admin).json()
    assert m["versions"][0]["metrics"]["ensemble"]["mdape_pct"] > 0


def test_import_validation_and_duplicates(client, admin):
    src = client.get("/api/admin/data-sources", headers=admin).json()
    sid = next(s["id"] for s in src if s["name"] == "User submissions")
    csv = ("locality,property_type,bhk,carpet_area,price,date,price_type\n"
           "Gota,Apartment,2,640,3950000,2026-10-15,user_submitted\n"
           "Gota,Apartment,2,640,3950000,2026-10-15,user_submitted\n"     # duplicate
           "Atlantis,Apartment,2,640,3950000,2026-10-15,user_submitted\n"  # unknown locality
           "Gota,Apartment,2,640,3950000,2026-10-15,made_up_type\n")       # invalid price_type
    r = client.post("/api/admin/imports", headers=admin, data={"source_id": str(sid)},
                    files={"file": ("test.csv", csv, "text/csv")}).json()
    assert (r["rows_imported"], r["rows_duplicate"], r["rows_invalid"]) == (1, 1, 2)
    assert r["status"] == "partial"


def test_locality_distinguishes_price_types(client):
    locs = client.get("/api/localities").json()
    assert len(locs) == 5
    for l in locs:
        assert l["verified_transactions"]["count"] == 0
        assert l["advertised_listings"]["median_psf"] > l["synthetic_transactions"]["median_psf_12m"]


def test_dpdp_export_and_delete(client):
    r = client.post("/api/auth/register", json={"email": "erase@example.com", "password": "abc12345",
                                                 "full_name": "Erase Me", "consent": True}).json()
    h = {"Authorization": f"Bearer {r['token']}"}
    client.post("/api/valuations", json=SAMPLE, headers=h)
    exp = client.get("/api/auth/me/export", headers=h).json()
    assert exp["account"]["consent_version"] and len(exp["valuations"]) == 1
    assert client.delete("/api/auth/me", headers=h).status_code == 200
    assert client.get("/api/auth/me", headers=h).status_code == 401


def test_public_methodology_reports_synthetic_metrics(client):
    m = client.get("/api/methodology").json()
    assert m["model"]["metrics"]["note"].startswith("Measured on SYNTHETIC")
    assert len(m["forecast_backtests"]) >= 1


# ---- Stage 1 bug-fix regression tests ---------------------------------------------------------
def _locality_id(client, name="Gota"):
    return next(l["id"] for l in client.get("/api/meta").json()["localities"] if l["name"] == name)


def _value(client, headers, **kw):
    body = dict(city="Ahmedabad", locality_id=_locality_id(client), property_type="Apartment", bhk=2, carpet_area=750,
                building_age=5, floor=3, total_floors=10, furnishing="Unfurnished", parking=1, condition="Good", amenities=[])
    body.update(kw)
    return client.post("/api/valuations", json=body, headers=headers)


def test_unusual_property_is_never_high_confidence(client, investor):
    """A1: properties unlike the training data get wider ranges, lower confidence and a warning."""
    normal = _value(client, investor).json()
    old = _value(client, investor, building_age=80).json()
    huge = _value(client, investor, carpet_area=20000, bhk=6).json()
    assert normal["unusual_features"] == []
    assert old["confidence_level"] != "High" and old["unusual_features"]
    assert huge["confidence_level"] == "Low" and len(huge["unusual_features"]) >= 2
    width = lambda v: (v["max_value"] - v["min_value"]) / v["estimated_value"]
    assert width(huge) > width(normal) * 1.5
    assert huge["risks"][0]["title"] == "Unusual property for our data"


def test_asking_price_sanity(client, investor):
    """A2: absurd asking prices are rejected or flagged, and don't inflate the investment score."""
    assert _value(client, investor, asking_price=1).status_code == 422
    v = _value(client, investor, asking_price=200_000).json()   # ₹2 lakh for a ~₹50 lakh flat: likely a typo
    assert v["pricing_verdict"].startswith("Check the asking price")
    assert any(r["title"] == "Asking price looks unrealistic" for r in v["risks"])


def test_unknown_fields_are_rejected(client, investor):
    """A12: a misspelt field must produce an error, not silently use a default."""
    r = client.post("/api/forecasts", json={"locality_id": 1, "infrastructure_pp": 2}, headers=investor)
    assert r.status_code == 422


def test_compare_text_says_bhk(client, investor):
    """A3: comparison explanation names the configuration correctly."""
    a, b = _value(client, investor).json()["id"], _value(client, investor, bhk=3, carpet_area=1000).json()["id"]
    text = client.post("/api/compare", json={"valuation_ids": [a, b]}, headers=investor).json()["explanation"]
    assert "2 BHK Apartment" in text and "3 BHK Apartment" in text


def test_blank_calculator_defaults_include_rent(client, investor):
    """A6: the blank calculator should not start with zero rent for buy-vs-rent."""
    d = client.get("/api/investment/defaults", headers=investor).json()
    assert d["monthly_rent"] > 0 and d["rent_if_not_buying"] > 0


def test_upgrade_message_is_plain_language(client, free):
    """Paid-feature messages use readable names and list only plans that truly include the feature."""
    r = client.post("/api/compare", json={"valuation_ids": [1, 2]}, headers=free)
    assert r.status_code == 402
    msg = r.json()["detail"]
    assert msg.startswith("Property comparison is included in the") and "Individual Report" not in msg
    assert "Premium" in msg


def test_dashboard_flags_attention_and_maps_properties(client, investor):
    # An asking price far above the estimate must show up in "Needs attention".
    vid = _value(client, investor, asking_price=60_000_000).json()["id"]
    d = client.get("/api/dashboard", headers=investor).json()
    assert "portfolio_value" not in d                      # vanity total removed
    mine = next(p for p in d["properties"] if p["id"] == vid)
    assert mine["lat"] and mine["lon"] and mine["attention_count"] >= 1
    flagged = next(a for a in d["attention"] if a["valuation_id"] == vid)
    assert flagged["items"][0]["level"] == "high"
    assert d["counts"]["needs_attention"] >= 1
    # Market moves list the user's localities first, and stay labelled as demo data.
    assert d["market_snapshot"][0]["yours"] is True and d["data_label"] == "synthetic_demo"


def test_valuation_numbers_add_up(client, investor):
    """Every figure on the result page must be consistent with the others (re-checked by hand formulas)."""
    v = client.post("/api/valuations", json=SAMPLE, headers=investor).json()
    est, area = v["estimated_value"], SAMPLE["carpet_area"]
    assert v["min_value"] < est < v["max_value"]
    assert v["price_per_sqft"] * area == pytest.approx(est, rel=0.01)
    assert v["asking_gap_pct"] == pytest.approx((SAMPLE["asking_price"] / est - 1) * 100, abs=0.15)
    # Scenarios compound the yearly growth rate from today's estimate.
    for name, s in v["forecast"]["scenarios"].items():
        for yrs in ("1", "3", "5"):
            assert s["values"][yrs] == pytest.approx(est * (1 + s["cagr_pct"] / 100) ** int(yrs), rel=0.01), (name, yrs)
    sc = v["forecast"]["scenarios"]
    assert sc["conservative"]["values"]["5"] < sc["base"]["values"]["5"] < sc["optimistic"]["values"]["5"]
    # Negotiation anchors come from the estimate and are in a sensible order.
    n = v["negotiation"]
    assert n["opening_offer"] < n["target_price"] <= n["walk_away_above"]
    # Gross yield = a year's rent ÷ value.
    if v["rental"]["available"]:
        r = v["rental"]
        assert r["annual_rent"] == pytest.approx(r["monthly_rent"] * 12, rel=0.01)
        assert r["gross_yield_pct"] == pytest.approx(r["annual_rent"] / est * 100, abs=0.06)
    # The investment score is the sum of its parts.
    s = v["investment_score"]
    assert s["score"] == pytest.approx(sum(b["points"] for b in s["breakdown"]), abs=1)
