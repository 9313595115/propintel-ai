"""Import-tool safety rules (Stage 2 audit items I1-I9) and official reference data."""
import pytest


def _source(client, admin, name, source_type, licence):
    r = client.post("/api/admin/data-sources", headers=admin,
                    json={"name": name, "source_type": source_type, "licence_status": licence})
    assert r.status_code == 200, r.text
    return r.json()["id"]


def _upload(client, admin, sid, csv, kind="prices", preview=False, loading_pct=None, name="t.csv"):
    data = {"source_id": str(sid), "kind": kind, "preview": "true" if preview else "false"}
    if loading_pct is not None:
        data["loading_pct"] = str(loading_pct)
    r = client.post("/api/admin/imports", headers=admin, data=data, files={"file": (name, csv, "text/csv")})
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture(scope="module")
def sources(client, admin):
    return {
        "pending": _source(client, admin, "Test pending provider", "licensed_provider", "pending"),
        "broker": _source(client, admin, "Test broker partner", "partner", "permission_granted"),
        "listings": _source(client, admin, "Test licensed listings feed", "licensed_provider", "licensed"),
        "gov": _source(client, admin, "Test government statistics", "government", "public_domain"),
    }


ROW = "Gota,Apartment,2,640,3950000,2026-10-15,reported_transaction,transaction\n"
HEAD = "locality,property_type,bhk,area,price,date,price_type,record_kind\n"


def test_i1_unlicensed_source_is_refused(client, admin, sources):
    r = _upload(client, admin, sources["pending"], HEAD + ROW)
    assert r["status"] == "failed" and "licence" in r["refused"]
    assert r["rows_imported"] == 0


def test_i2_source_type_limits_price_types(client, admin, sources):
    bad = HEAD + "Gota,Apartment,2,640,3950000,2026-10-15,verified_transaction,transaction\n"
    r = _upload(client, admin, sources["broker"], bad, preview=True)
    assert r["rows_invalid"] == 1 and "can't come from a 'partner' source" in r["errors"][0]["error"]
    # A listing row can't be called a sale.
    bad2 = HEAD + "Gota,Apartment,2,640,3950000,2026-10-15,advertised_listing,transaction\n"
    r2 = _upload(client, admin, sources["listings"], bad2, preview=True)
    assert r2["rows_invalid"] == 1 and "a transaction row can't have" in r2["errors"][0]["error"]
    # Government sources can't supply property prices other than verified sales / guidance.
    r3 = _upload(client, admin, sources["gov"], HEAD + ROW, preview=True)
    assert r3["rows_invalid"] == 1


def test_i3_listing_duplicates_across_files(client, admin, sources):
    csv = HEAD + "Shela,Apartment,3,980,7400000,2026-11-02,advertised_listing,listing\n"
    first = _upload(client, admin, sources["listings"], csv, name="a.csv")
    second = _upload(client, admin, sources["listings"], csv, name="b.csv")
    assert first["rows_imported"] == 1
    assert (second["rows_imported"], second["rows_duplicate"]) == (0, 1)


def test_i4_preview_saves_nothing_and_undo_removes_everything(client, admin, sources):
    before = client.get("/api/admin/overview", headers=admin).json()["transactions"]
    csv = HEAD + ROW + "Shela,Apartment,3,1000,7100000,2026-09-01,reported_transaction,transaction\n"
    p = _upload(client, admin, sources["broker"], csv, preview=True)
    assert p["preview"] and p["rows_imported"] == 2 and len(p["sample"]) == 2
    assert client.get("/api/admin/overview", headers=admin).json()["transactions"] == before
    r = _upload(client, admin, sources["broker"], csv)
    assert r["rows_imported"] == 2
    assert client.get("/api/admin/overview", headers=admin).json()["transactions"] == before + 2
    u = client.post(f"/api/admin/imports/{r['id']}/undo", headers=admin).json()
    assert u["rows_removed"] == 2
    assert client.get("/api/admin/overview", headers=admin).json()["transactions"] == before
    again = client.post(f"/api/admin/imports/{r['id']}/undo", headers=admin)
    assert again.status_code == 400   # can't undo twice


def test_i5_locality_spellings_and_suggestions(client, admin, sources):
    csv = (HEAD + "S.G. Highway,Apartment,2,700,6100000,2026-08-01,reported_transaction,transaction\n"
           "Sarkhej-Gandhinagar Highway,Apartment,2,710,6150000,2026-08-02,reported_transaction,transaction\n"
           "Bopal (South),Apartment,2,700,5000000,2026-08-03,reported_transaction,transaction\n"
           "Shella,Apartment,2,700,5000000,2026-08-03,reported_transaction,transaction\n")
    r = _upload(client, admin, sources["broker"], csv, preview=True)
    assert r["rows_imported"] == 3
    assert "Did you mean 'Shela'" in r["errors"][0]["error"]


def test_i6_units_and_area_basis(client, admin, sources):
    head = "locality,property_type,bhk,area,area_unit,area_basis,price,date,price_type,record_kind\n"
    sqm = head + "Gota,Apartment,2,60,sqm,carpet,3950000,2026-10-15,reported_transaction,transaction\n"
    r = _upload(client, admin, sources["broker"], sqm, preview=True)
    assert r["rows_imported"] == 1 and r["sample"][0]["carpet_sqft"] == 646   # 60 sq m = 645.8 sq ft
    sbu = head + "Gota,Apartment,2,1300,sqft,super_built_up,5000000,2026-10-15,reported_transaction,transaction\n"
    no_loading = _upload(client, admin, sources["broker"], sbu, preview=True)
    assert no_loading["rows_invalid"] == 1 and "loading %" in no_loading["errors"][0]["error"]
    ok = _upload(client, admin, sources["broker"], sbu, preview=True, loading_pct=30)
    assert ok["sample"][0]["carpet_sqft"] == 1000   # 1300 / 1.30


def test_i8_personal_data_columns_refused(client, admin, sources):
    csv = "locality,property_type,area,price,date,price_type,buyer_name,seller_phone\n" \
          "Gota,Apartment,640,3950000,2026-10-15,reported_transaction,A Person,9999999999\n"
    r = _upload(client, admin, sources["broker"], csv)
    assert r["status"] == "failed" and "personal data" in r["refused"]
    assert "buyer_name" in r["refused"] and "seller_phone" in r["refused"]


def test_i9_real_imports_do_not_enter_demo_analytics(client, admin, investor, sources):
    from app.engines import datastore
    loc = client.get("/api/localities").json()
    gota = next(l for l in loc if l["name"] == "Gota")
    before = gota["synthetic_transactions"]
    r = _upload(client, admin, sources["broker"], HEAD + "Gota,Apartment,2,655,4100000,2026-11-20,reported_transaction,transaction\n")
    assert r["rows_imported"] == 1
    datastore.invalidate()
    assert datastore.analytics_mode() == "synthetic"
    from app.database import SessionLocal
    with SessionLocal() as db:
        data = datastore.load(db, force=True)
    assert set(data["txn"]["price_type"]) == {"synthetic_demo"}   # the real row is stored but kept apart
    after = next(l for l in client.get("/api/localities").json() if l["name"] == "Gota")
    assert after["synthetic_transactions"] == before                 # demo figures unchanged
    assert after["verified_transactions"]["count"] == 0
    client.post(f"/api/admin/imports/{r['id']}/undo", headers=admin)


def test_i7_official_index_and_guidance(client, admin, sources):
    idx = ("series,geography,period,value,base,yoy_pct,published_on,source_url\n"
           "NHB_RESIDEX,Ahmedabad,2025Q3,150.5,2017-18=100,6.0,2025-12-01,https://example.org/release-sep\n"
           "NHB_RESIDEX,Ahmedabad,2025Q4,151.0,2017-18=100,6.8,2026-03-01,https://example.org/release-dec\n"
           "NHB_RESIDEX,Ahmedabad,2025-Q5,1,,,,https://example.org/x\n"            # bad period
           "NHB_RESIDEX,Ahmedabad,2025Q2,140,,,,not-a-link\n")                      # missing link
    r = _upload(client, admin, sources["gov"], idx, kind="index")
    assert (r["rows_imported"], r["rows_invalid"]) == (2, 2)
    off = client.get("/api/official").json()
    s = next(x for x in off["index_series"] if x["series"] == "NHB_RESIDEX")
    assert [p["period"] for p in s["points"]] == ["2025Q3", "2025Q4"]
    # Revisions are not silently overwritten.
    rev = _upload(client, admin, sources["gov"], idx.splitlines()[0] + "\n" +
                  "NHB_RESIDEX,Ahmedabad,2025Q4,152.0,,,,https://example.org/rev\n", kind="index")
    assert rev["rows_invalid"] == 1 and "already stored" in rev["errors"][0]["error"]
    # Index data can only come from government sources.
    wrong = _upload(client, admin, sources["broker"], idx, kind="index")
    assert wrong["status"] == "failed"

    g = ("locality,zone,rate_kind,rate_per_sqm,effective_from,checked_on,source_url\n"
         "Gota,Test zone A,residential_built,40000,2023-04-15,2026-12-01,https://example.org/jantri\n")
    gr = _upload(client, admin, sources["gov"], g, kind="guidance")
    assert gr["rows_imported"] == 1
    lid = next(l["id"] for l in client.get("/api/meta").json()["localities"] if l["name"] == "Gota")
    detail = client.get(f"/api/localities/{lid}").json()
    assert detail["guidance_rates"][0]["rate_per_sqft"] == round(40000 / 10.7639)
    # Clean up so other tests see the original state.
    client.post(f"/api/admin/imports/{r['id']}/undo", headers=admin)
    client.post(f"/api/admin/imports/{gr['id']}/undo", headers=admin)
    assert not any(x["series"] == "NHB_RESIDEX" for x in client.get("/api/official").json()["index_series"])


def test_official_metro_facts_replace_placeholders(client):
    off = client.get("/api/official").json()
    metro = [i for i in off["city_infrastructure"] if i["category"] == "metro"]
    assert len(metro) == 4 and all(i["source_url"] and i["as_of"] for i in metro)
    assert any(i["status"] == "approved" and "Phase 2A" in i["name"] for i in metro)
    lid = client.get("/api/meta").json()["localities"][0]["id"]
    local = client.get(f"/api/localities/{lid}").json()["infrastructure"]
    assert not any(i["category"] == "metro" for i in local)                       # no fake "nearest metro" any more
    assert all(i["distance_km"] is None and i["lat"] is None for i in local if i["status"] == "placeholder")
    # Sources whose reuse terms aren't confirmed are listed as not usable.
    rbi = next(s for s in off["sources"] if s["name"].startswith("Reserve Bank"))
    assert rbi["usable"] is False
