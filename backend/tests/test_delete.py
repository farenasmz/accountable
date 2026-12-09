def impact(client, kind, id_):
    return client.get(f"/api/{kind}/{id_}/delete-impact").json()


def counts(client):
    return {k: len(client.get(f"/api/{k}").json()) for k in ("organizations", "contacts", "deals", "activities")}


def build(api):
    org = api.org("Northwind Ltd")
    c1, c2 = api.contact(org["id"], "A", "One"), api.contact(org["id"], "B", "Two")
    d1 = api.deal(org["id"], name="D1", contact_id=c1["id"])
    d2 = api.deal(org["id"], name="D2", contact_id=c1["id"])
    api.deal(org["id"], name="D3")
    api.activity(contact_id=c1["id"])
    api.activity(contact_id=c1["id"], type="call")
    api.activity(deal_id=d1["id"])
    return org, c1, c2, d1, d2


def test_delete_organization_keeps_contacts_and_deals(client, api):
    org, c1, c2, d1, d2 = build(api)
    assert impact(client, "organizations", org["id"]) == {
        "kind": "organization",
        "name": "Northwind Ltd",
        "contacts": 2,
        "deals": 3,
        "activities": 0,
    }
    before = counts(client)
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    after = counts(client)
    assert after == {**before, "organizations": 0}
    assert api.get("contacts", c1["id"])["organization_id"] is None
    assert api.get("contacts", c1["id"])["organization_name"] is None
    assert api.get("deals", d1["id"])["organization_id"] is None


def test_delete_contact_deletes_activities_and_keeps_deals(client, api):
    org, c1, c2, d1, d2 = build(api)
    imp = impact(client, "contacts", c1["id"])
    assert (imp["activities"], imp["deals"]) == (2, 2)
    before = counts(client)
    client.delete(f"/api/contacts/{c1['id']}")
    after = counts(client)
    assert before["contacts"] - after["contacts"] == 1
    assert before["activities"] - after["activities"] == imp["activities"]
    assert after["deals"] == before["deals"]
    assert api.get("deals", d1["id"])["contact_id"] is None
    assert len(api.timeline("deals", d1["id"])) == 1  # the deal's own activity stays


def test_delete_deal_deletes_its_activities_including_stage_changes(client, api):
    org, c1, c2, d1, d2 = build(api)
    client.post(f"/api/deals/{d1['id']}/move", json={"stage": "qualified", "position": 0})
    imp = impact(client, "deals", d1["id"])
    assert imp["activities"] == 2  # a note and a stage change
    before = counts(client)
    client.delete(f"/api/deals/{d1['id']}")
    after = counts(client)
    assert before["activities"] - after["activities"] == imp["activities"]
    assert before["deals"] - after["deals"] == 1
    assert after["contacts"] == before["contacts"]


def test_delete_impact_counts_match_on_sample_data(sample_client):
    c = sample_client
    for kind, path in (("organizations", "organizations"), ("contacts", "contacts"), ("deals", "deals")):
        first = c.get(f"/api/{path}").json()[0]
        imp = c.get(f"/api/{path}/{first['id']}/delete-impact").json()
        before = counts(c)
        c.delete(f"/api/{path}/{first['id']}")
        after = counts(c)
        assert before["activities"] - after["activities"] == imp["activities"]
        assert before["contacts"] == after["contacts"] + (1 if kind == "contacts" else 0)
        assert before["deals"] == after["deals"] + (1 if kind == "deals" else 0)
