"""Test setup: a separate throw-away database, seeded once per test run."""
import os
import tempfile
from pathlib import Path

_tmp = Path(tempfile.mkdtemp(prefix="propintel_test_"))
os.environ["DATABASE_URL"] = f"sqlite:///{(_tmp / 'test.db').as_posix()}"
os.environ["REPORTS_DIR"] = str(_tmp / "reports")
os.environ["ANTHROPIC_API_KEY"] = ""   # tests use the rule-based assistant (no network, no cost)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402


@pytest.fixture(scope="session")
def client():
    from app import seed
    from app.engines import valuation
    valuation.MODEL_DIR = _tmp / "models"   # don't overwrite the dev model
    seed.reset()
    with seed.SessionLocal() as db:
        seed.seed(db)
    from app.main import app
    with TestClient(app) as c:
        yield c


def login(client, email, password):
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture(scope="session")
def investor(client):
    return login(client, "investor@propintel.demo", "Investor@Demo2026")


@pytest.fixture(scope="session")
def admin(client):
    return login(client, "admin@propintel.demo", "Admin@Demo2026")


@pytest.fixture(scope="session")
def free(client):
    return login(client, "free@propintel.demo", "Free@Demo2026")
