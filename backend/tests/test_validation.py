def fields(response):
    return {e["loc"][-1] for e in response.json()["detail"]}


def test_required_fields_are_rejected_with_clear_errors(client, api):
    org = api.org()
    assert fields(client.post("/api/organizations", json={"name": "  "})) == {"name"}
    r = client.post("/api/contacts", json={"first_name": "", "last_name": "", "organization_id": org["id"]})
    assert r.status_code == 422 and fields(r) == {"first_name", "last_name"}
    r = client.post("/api/deals", json={"name": "", "organization_id": org["id"]})
    assert r.status_code == 422 and {"name", "value"} <= fields(r)


def test_contact_and_deal_need_an_organization_on_create(client, api):
    assert fields(client.post("/api/contacts", json={"first_name": "A", "last_name": "B"})) == {"organization_id"}
    assert fields(client.post("/api/deals", json={"name": "D", "value": 100})) == {"organization_id"}
    assert fields(client.post("/api/contacts", json={"first_name": "A", "last_name": "B", "organization_id": 999})) == {
        "organization_id"
    }


def test_contact_and_deal_need_an_organization_on_update(client, api):
    org = api.org()
    c = api.contact(org["id"])
    d = api.deal(org["id"])
    r = client.put(f"/api/contacts/{c['id']}", json={"first_name": "A", "last_name": "B", "organization_id": None})
    assert r.status_code == 422 and fields(r) == {"organization_id"}
    r = client.put(f"/api/deals/{d['id']}", json={"name": "D", "organization_id": None, "value": 1, "stage": "new"})
    assert r.status_code == 422 and fields(r) == {"organization_id"}


def test_contact_or_deal_left_with_no_organization_cannot_be_saved_until_given_one(client, api):
    org = api.org()
    c = api.contact(org["id"])
    d = api.deal(org["id"])
    client.delete(f"/api/organizations/{org['id']}")
    assert api.get("contacts", c["id"])["organization_id"] is None
    body = {"first_name": "Ada", "last_name": "L", "organization_id": None}
    assert client.put(f"/api/contacts/{c['id']}", json=body).status_code == 422
    new_org = api.org("New Org")
    body["organization_id"] = new_org["id"]
    assert client.put(f"/api/contacts/{c['id']}", json=body).status_code == 200
    dbody = {"name": "D", "organization_id": new_org["id"], "value": 5, "stage": "new"}
    assert client.put(f"/api/deals/{d['id']}", json={**dbody, "organization_id": None}).status_code == 422
    assert client.put(f"/api/deals/{d['id']}", json=dbody).status_code == 200


def test_deal_contact_must_belong_to_the_deals_organization(client, api):
    a, b = api.org("A"), api.org("B")
    cb = api.contact(b["id"])
    r = client.post("/api/deals", json={"name": "D", "organization_id": a["id"], "contact_id": cb["id"], "value": 1})
    assert r.status_code == 422 and fields(r) == {"contact_id"}
    d = api.deal(a["id"])
    body = {"name": "D", "organization_id": a["id"], "contact_id": cb["id"], "value": 1, "stage": "new"}
    assert client.put(f"/api/deals/{d['id']}", json=body).status_code == 422


def test_changing_the_organization_clears_the_contact(client, api):
    a, b = api.org("A"), api.org("B")
    ca = api.contact(a["id"])
    d = api.deal(a["id"], contact_id=ca["id"])
    body = {"name": "D", "organization_id": b["id"], "contact_id": ca["id"], "value": 1, "stage": "new"}
    r = client.put(f"/api/deals/{d['id']}", json=body)
    assert r.status_code == 200 and r.json()["contact_id"] is None and r.json()["organization_id"] == b["id"]


def test_moving_a_contact_to_another_organization_clears_it_from_deals_there(client, api):
    a, b = api.org("A"), api.org("B")
    c = api.contact(a["id"])
    d = api.deal(a["id"], contact_id=c["id"])
    client.put(f"/api/contacts/{c['id']}", json={"first_name": "Ada", "last_name": "L", "organization_id": b["id"]})
    assert api.get("deals", d["id"])["contact_id"] is None


def test_stage_change_activities_cannot_be_created_edited_or_given_a_follow_up(client, api):
    org = api.org()
    d = api.deal(org["id"], stage="proposal")
    r = client.post(
        "/api/activities",
        json={"type": "stage_change", "deal_id": d["id"], "description": "x", "occurred_at": "2026-12-06"},
    )
    assert r.status_code == 422
    client.post(f"/api/deals/{d['id']}/move", json={"stage": "won", "position": 0})
    sc = api.timeline("deals", d["id"])[0]
    assert sc["type"] == "stage_change"
    body = {"type": "note", "description": "edited", "occurred_at": "2026-12-06", "follow_up_date": "2026-12-20"}
    assert client.put(f"/api/activities/{sc['id']}", json=body).status_code == 422
    assert client.patch(f"/api/activities/{sc['id']}", json={"done": True}).status_code == 422
    assert client.delete(f"/api/activities/{sc['id']}").status_code == 422


def test_an_activity_needs_exactly_one_of_contact_or_deal(client, api):
    org = api.org()
    c, d = api.contact(org["id"]), api.deal(org["id"])
    base = {"type": "note", "description": "x", "occurred_at": "2026-12-06"}
    assert client.post("/api/activities", json=base).status_code == 422
    assert client.post("/api/activities", json={**base, "contact_id": c["id"], "deal_id": d["id"]}).status_code == 422


def test_activity_edit_delete_and_done(client, api):
    org = api.org()
    c = api.contact(org["id"])
    a = api.activity(contact_id=c["id"], type="call", follow_up_date="2026-12-10")
    r = client.put(
        f"/api/activities/{a['id']}", json={"type": "email", "description": "Changed", "occurred_at": "2026-12-05"}
    )
    assert r.json()["type"] == "email" and r.json()["follow_up_date"] is None
    assert client.patch(f"/api/activities/{a['id']}", json={"done": True}).status_code == 422  # no follow-up now
    b = api.activity(contact_id=c["id"], follow_up_date="2026-12-10")
    assert client.patch(f"/api/activities/{b['id']}", json={"done": True}).json()["done"] is True
    assert client.delete(f"/api/activities/{b['id']}").status_code == 204
    assert client.get(f"/api/activities/{b['id']}").status_code == 404


def test_unknown_records_return_404(client):
    assert client.get("/api/deals/1").status_code == 404
    assert client.delete("/api/contacts/1").status_code == 404
