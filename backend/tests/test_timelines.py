def test_contact_timeline_includes_activities_on_their_deals(client, api):
    org = api.org()
    ada, bob = api.contact(org["id"], "Ada", "A"), api.contact(org["id"], "Bob", "B")
    deal = api.deal(org["id"], name="Deal", stage="proposal", contact_id=ada["id"])
    other = api.deal(org["id"], name="Other", contact_id=bob["id"])
    api.activity(contact_id=ada["id"], description="own", occurred_at="2026-12-01")
    api.activity(deal_id=deal["id"], description="on deal", occurred_at="2026-12-03")
    api.activity(contact_id=bob["id"], description="bob's")
    api.activity(deal_id=other["id"], description="bob's deal")
    tl = api.timeline("contacts", ada["id"])
    assert [a["description"] for a in tl] == ["on deal", "own"]
    assert tl[0]["subject_kind"] == "deal" and tl[0]["subject_name"] == "Deal"
    assert tl[1]["subject_kind"] == "contact" and tl[1]["organization_name"] == org["name"]


def test_organization_timeline_has_everything_newest_first_with_stage_changes(client, api):
    a, b = api.org("A"), api.org("B")
    c = api.contact(a["id"])
    d = api.deal(a["id"], stage="new")
    api.activity(contact_id=c["id"], description="contact note", occurred_at="2026-11-01")
    api.activity(deal_id=d["id"], description="deal note", occurred_at="2026-11-20")
    client.post(f"/api/deals/{d['id']}/move", json={"stage": "qualified", "position": 0})  # today
    ob = api.contact(b["id"], "Zed", "Z")
    api.activity(contact_id=ob["id"], description="elsewhere")
    tl = api.timeline("organizations", a["id"])
    assert [x["description"] for x in tl] == ["Moved from New to Qualified", "deal note", "contact note"]
    assert [x["occurred_at"] for x in tl] == sorted((x["occurred_at"] for x in tl), reverse=True)


def test_deal_timeline_and_same_day_order(client, api):
    org = api.org()
    d = api.deal(org["id"])
    api.activity(deal_id=d["id"], description="first")
    api.activity(deal_id=d["id"], description="second")
    assert [x["description"] for x in api.timeline("deals", d["id"])] == ["second", "first"]
