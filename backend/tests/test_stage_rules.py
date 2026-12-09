import pytest

STAGE_PROBABILITY = {"new": 5, "qualified": 15, "proposal": 35, "negotiation": 70, "won": 100, "lost": 0}


@pytest.mark.parametrize("stage,prob", STAGE_PROBABILITY.items())
def test_moving_to_each_stage_sets_its_probability(client, api, stage, prob):
    org = api.org()
    start = "lost" if stage == "new" else "new"
    deal = api.deal(org["id"], stage=start)
    r = client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "position": 0})
    assert r.status_code == 200
    assert r.json()["stage"] == stage and r.json()["probability"] == prob


def test_stage_change_activity_is_created(client, api):
    org = api.org()
    deal = api.deal(org["id"], stage="proposal")
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "negotiation", "position": 0})
    tl = api.timeline("deals", deal["id"])
    assert [(a["type"], a["description"]) for a in tl] == [("stage_change", "Moved from Proposal to Negotiation")]
    assert tl[0]["occurred_at"] == "2026-12-06"


def test_moving_within_a_column_adds_no_entry_and_keeps_probability(client, api):
    org = api.org()
    deal = api.deal(org["id"], stage="proposal", probability=50)
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "proposal", "position": 0})
    assert api.timeline("deals", deal["id"]) == []
    assert api.get("deals", deal["id"])["probability"] == 50


def test_won_sets_close_date_and_makes_contact_a_customer(client, api):
    org = api.org()
    lead = api.contact(org["id"], status="lead")
    deal = api.deal(org["id"], stage="negotiation", contact_id=lead["id"], close_date="2027-01-15")
    r = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "position": 0})
    assert r.json()["close_date"] == "2026-12-06"
    assert api.get("contacts", lead["id"])["status"] == "customer"


def test_won_leaves_an_existing_customer_unchanged(client, api):
    org = api.org()
    cust = api.contact(org["id"], status="customer")
    deal = api.deal(org["id"], stage="negotiation", contact_id=cust["id"])
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "position": 0})
    assert api.get("contacts", cust["id"])["status"] == "customer"


def test_lost_sets_close_date_but_not_contact_status(client, api):
    org = api.org()
    lead = api.contact(org["id"], status="qualified")
    deal = api.deal(org["id"], stage="proposal", contact_id=lead["id"], close_date="2027-02-01")
    r = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "lost", "position": 0})
    assert r.json()["close_date"] == "2026-12-06" and r.json()["probability"] == 0
    assert api.get("contacts", lead["id"])["status"] == "qualified"


def test_leaving_won_or_lost_keeps_date_and_contact_status(client, api):
    org = api.org()
    c = api.contact(org["id"], status="lead")
    deal = api.deal(org["id"], stage="negotiation", contact_id=c["id"])
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "position": 0})
    r = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "negotiation", "position": 0})
    assert r.json()["close_date"] == "2026-12-06"
    assert r.json()["probability"] == 70
    assert api.get("contacts", c["id"])["status"] == "customer"


def test_probability_set_by_hand_survives_edits_until_the_stage_changes(client, api):
    org = api.org()
    deal = api.deal(org["id"], stage="qualified")
    body = {
        "name": deal["name"],
        "organization_id": org["id"],
        "stage": "qualified",
        "value": deal["value"],
        "probability": 42,
    }
    assert client.put(f"/api/deals/{deal['id']}", json=body).json()["probability"] == 42
    body["name"] = "Renamed"
    assert client.put(f"/api/deals/{deal['id']}", json=body).json()["probability"] == 42
    body["stage"] = "proposal"
    r = client.put(f"/api/deals/{deal['id']}", json=body).json()
    assert r["probability"] == 35
    assert [a["description"] for a in api.timeline("deals", deal["id"])] == ["Moved from Qualified to Proposal"]


def test_deal_without_a_contact_moves_to_won(client, api):
    org = api.org()
    deal = api.deal(org["id"], stage="proposal")
    assert client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "position": 0}).status_code == 200


def test_edit_to_won_follows_the_same_rules(client, api):
    org = api.org()
    c = api.contact(org["id"], status="lead")
    deal = api.deal(org["id"], stage="proposal", contact_id=c["id"])
    body = {
        "name": deal["name"],
        "organization_id": org["id"],
        "contact_id": c["id"],
        "stage": "won",
        "value": deal["value"],
    }
    r = client.put(f"/api/deals/{deal['id']}", json=body).json()
    assert r["probability"] == 100 and r["close_date"] == "2026-12-06"
    assert api.get("contacts", c["id"])["status"] == "customer"


def test_new_deal_defaults_to_its_stage_probability(client, api):
    org = api.org()
    assert api.deal(org["id"], stage="proposal")["probability"] == 35


def test_deal_created_in_won_gets_close_date_and_customer_contact(client, api):
    org = api.org()
    lead = api.contact(org["id"], status="lead")
    deal = api.deal(org["id"], stage="won", contact_id=lead["id"])
    assert deal["close_date"] == "2026-12-06"
    assert api.get("contacts", lead["id"])["status"] == "customer"


def test_deal_created_in_lost_gets_close_date_and_keeps_given_date(client, api):
    org = api.org()
    assert api.deal(org["id"], stage="lost")["close_date"] == "2026-12-06"
    assert api.deal(org["id"], stage="won", close_date="2026-11-20")["close_date"] == "2026-11-20"


def test_reassigning_a_contact_clears_it_from_deals_with_no_organization(client, api):
    a, b = api.org("A"), api.org("B")
    c = api.contact(a["id"])
    d = api.deal(a["id"], contact_id=c["id"])
    client.delete(f"/api/organizations/{a['id']}")
    assert api.get("deals", d["id"])["organization_id"] is None
    r = client.put(
        f"/api/contacts/{c['id']}",
        json={"first_name": "Ada", "last_name": "Lovelace", "organization_id": b["id"], "status": "lead"},
    )
    assert r.status_code == 200
    assert api.get("deals", d["id"])["contact_id"] is None
