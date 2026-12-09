import pytest
from fastapi.testclient import TestClient

from app.main import create_app

TODAY = "2026-12-06"


@pytest.fixture(autouse=True)
def fixed_today(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY)


@pytest.fixture
def client(tmp_path):
    """An app with an empty database of its own."""
    with TestClient(create_app(tmp_path / "test.db", seed_new=False)) as c:
        yield c


@pytest.fixture
def sample_client(tmp_path):
    """An app whose new database was filled with the sample data on first start."""
    with TestClient(create_app(tmp_path / "sample.db")) as c:
        yield c


class Api:
    """Small helpers for building records through the API."""

    def __init__(self, client: TestClient):
        self.c = client

    def org(self, name="Acme Ltd", **kw):
        r = self.c.post("/api/organizations", json={"name": name, **kw})
        assert r.status_code == 201, r.text
        return r.json()

    def contact(self, org_id, first="Ada", last="Lovelace", status="lead", **kw):
        r = self.c.post(
            "/api/contacts",
            json={"first_name": first, "last_name": last, "organization_id": org_id, "status": status, **kw},
        )
        assert r.status_code == 201, r.text
        return r.json()

    def deal(self, org_id, name="Big deal", stage="new", value=1_000_000, contact_id=None, **kw):
        r = self.c.post(
            "/api/deals",
            json={
                "name": name,
                "organization_id": org_id,
                "stage": stage,
                "value": value,
                "contact_id": contact_id,
                **kw,
            },
        )
        assert r.status_code == 201, r.text
        return r.json()

    def activity(self, **kw):
        body = {"type": "note", "description": "A note", "occurred_at": TODAY, **kw}
        r = self.c.post("/api/activities", json=body)
        assert r.status_code == 201, r.text
        return r.json()

    def get(self, kind, id_):
        return self.c.get(f"/api/{kind}/{id_}").json()

    def timeline(self, kind, id_):
        return self.c.get(f"/api/{kind}/{id_}/timeline").json()


@pytest.fixture
def api(client):
    return Api(client)
