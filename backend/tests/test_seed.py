from datetime import date, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.db import activities, contacts, deals, make_engine, organizations
from app.main import create_app
from app.seed import seed


def count(engine, table):
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(table)).scalar_one()


def test_sample_data_size_and_variety(sample_client):
    c = sample_client
    orgs = c.get("/api/organizations").json()
    contacts_ = c.get("/api/contacts").json()
    deals_ = c.get("/api/deals").json()
    acts = c.get("/api/activities").json()
    assert len(orgs) == 25 and len({o["industry"] for o in orgs}) == 6
    assert len(contacts_) == 120 and {x["status"] for x in contacts_} == {"lead", "qualified", "customer"}
    assert len(deals_) == 40 and {d["stage"] for d in deals_} == {
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    }
    assert 450 <= len(acts) <= 600
    assert {a["type"] for a in acts} == {"note", "call", "email", "stage_change"}
    assert all(o["contact_count"] > 0 for o in orgs)
    assert all(d["organization_id"] and d["contact_id"] for d in deals_)


def check_relative_to(client, today: date):
    d = client.get("/api/dashboard").json()
    assert 4 <= d["late_deals"] <= 5
    assert len(d["overdue"]) >= 5
    assert len(d["upcoming"]) >= 5
    assert d["deals_won_this_month"] >= 1
    assert all(m["deals_won"] >= 1 for m in d["months"])  # won deals across the past 12 months
    assert d["open_deals"] > 0 and d["expected_revenue"] > 0
    acts = client.get("/api/activities").json()
    assert all(date.fromisoformat(a["occurred_at"]) <= today for a in acts)
    deals_ = client.get("/api/deals").json()
    open_ = [x for x in deals_ if x["stage"] in ("new", "qualified", "proposal", "negotiation")]
    future = [x for x in open_ if date.fromisoformat(x["close_date"]) >= today]
    assert max(date.fromisoformat(x["close_date"]) for x in future) <= today + timedelta(days=95)
    assert any(
        x["stage"] == "won" and date.fromisoformat(x["close_date"]) < today - timedelta(days=300) for x in deals_
    )


def test_dates_are_relative_to_the_day_the_data_is_created(tmp_path, monkeypatch):
    for today in (date(2026, 12, 6), date(2027, 3, 31), date(2026, 12, 1), date(2028, 2, 29)):
        monkeypatch.setenv("ACCOUNTABLE_TODAY", today.isoformat())
        with TestClient(create_app(tmp_path / f"{today}.db")) as c:
            check_relative_to(c, today)


def test_seed_empty_leaves_empty_tables(tmp_path):
    engine = make_engine(tmp_path / "e.db")
    seed(engine)
    assert count(engine, deals) == 40
    seed(engine, empty=True)
    assert all(count(engine, t) == 0 for t in (organizations, contacts, deals, activities))


def test_reseeding_resets_to_the_sample_data(tmp_path):
    engine = make_engine(tmp_path / "r.db")
    seed(engine)
    with engine.begin() as conn:
        conn.execute(organizations.delete().where(organizations.c.id <= 5))
    seed(engine)
    assert count(engine, organizations) == 25


def test_only_a_new_database_is_seeded_and_changes_survive_a_restart(tmp_path):
    path = tmp_path / "persist.db"
    with TestClient(create_app(path)) as c:
        assert len(c.get("/api/organizations").json()) == 25
        c.post("/api/organizations", json={"name": "Added by hand"})
    with TestClient(create_app(path)) as c:  # restart
        names = [o["name"] for o in c.get("/api/organizations").json()]
        assert len(names) == 26 and "Added by hand" in names
    seed(make_engine(path), empty=True)
    with TestClient(create_app(path)) as c:  # an emptied database stays empty
        assert c.get("/api/organizations").json() == []
        assert c.post("/api/organizations", json={"name": "First"}).status_code == 201


def test_ten_times_the_data(tmp_path):
    engine = make_engine(tmp_path / "big.db")
    seed(engine, scale=10)
    assert count(engine, deals) == 400 and count(engine, contacts) == 1200 and count(engine, organizations) == 250
