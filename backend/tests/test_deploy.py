"""Online (Render free plan) behaviour: local files can vanish on every restart."""
from pathlib import Path

from sqlalchemy import func, select

from app.engines import valuation
from app.models import ModelVersion, Report


def test_model_rebuilds_without_a_new_version(client):
    from app.seed import SessionLocal
    with SessionLocal() as db:
        before = db.scalar(select(func.count(ModelVersion.id)))
        active = db.scalars(select(ModelVersion).where(ModelVersion.is_active.is_(True),
                                                       ModelVersion.engine == "valuation")).one().version
        for f in valuation.MODEL_DIR.glob("*.joblib"):
            f.unlink()
        valuation._bundle = None
        bundle = valuation.get_model(db)
        assert bundle["version"] == active
        assert db.scalar(select(func.count(ModelVersion.id))) == before
        assert (valuation.MODEL_DIR / "valuation_active.joblib").exists()


def test_missing_report_pdf_is_rebuilt(client, investor):
    vid = client.get("/api/valuations", headers=investor).json()[0]["id"]
    rep = client.post("/api/reports", json={"valuation_id": vid}, headers=investor).json()
    from app.seed import SessionLocal
    with SessionLocal() as db:
        Path(db.get(Report, rep["id"]).file_path).unlink()
    pdf = client.get(f"/api/reports/{rep['id']}/download", headers=investor)
    assert pdf.status_code == 200 and pdf.content[:4] == b"%PDF"
