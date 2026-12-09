def build(client, api):
    org = api.org()
    c = api.contact(org["id"], status="lead")
    deals = {
        "new": api.deal(org["id"], name="New", stage="new", value=1_000_000),
        "qualified": api.deal(org["id"], name="Q", stage="qualified", value=2_000_000),
        "negotiation": api.deal(
            org["id"], name="N", stage="negotiation", value=4_000_000, contact_id=c["id"], close_date="2026-12-20"
        ),
        "won_dec": api.deal(org["id"], name="Won Dec", stage="won", value=500_000, close_date="2026-12-02"),
        "won_oct": api.deal(org["id"], name="Won Oct", stage="won", value=800_000, close_date="2026-10-15"),
        "won_old": api.deal(org["id"], name="Won 2025", stage="won", value=300_000, close_date="2025-12-20"),
        "lost": api.deal(org["id"], name="Lost", stage="lost", value=700_000, close_date="2026-09-01"),
    }
    return org, c, deals


def dash(client):
    r = client.get("/api/dashboard")
    assert r.status_code == 200
    return r.json()


def test_headline_figures_use_each_deals_own_probability_and_only_open_deals(client, api):
    org, c, deals = build(client, api)
    d = dash(client)
    assert d["open_deals"] == 3
    assert d["open_value"] == 7_000_000
    # 1,000,000 x 5% + 2,000,000 x 15% + 4,000,000 x 70%
    assert d["expected_revenue"] == 50_000 + 300_000 + 2_800_000
    assert d["won_this_month"] == 500_000 and d["deals_won_this_month"] == 1


def test_a_hand_set_probability_changes_expected_revenue(client, api):
    org, c, deals = build(client, api)
    d0 = deals["qualified"]
    body = {"name": "Q", "organization_id": org["id"], "stage": "qualified", "value": d0["value"], "probability": 50}
    client.put(f"/api/deals/{d0['id']}", json=body)
    assert dash(client)["expected_revenue"] == 50_000 + 1_000_000 + 2_800_000


def test_twelve_month_series_with_empty_months_as_zero(client, api):
    build(client, api)
    months = dash(client)["months"]
    assert [m["month"] for m in months][0] == "2026-01" and months[-1]["month"] == "2026-12"
    assert len(months) == 12
    by = {m["month"]: m for m in months}
    assert (by["2026-12"]["revenue"], by["2026-12"]["deals_won"]) == (500_000, 1)
    assert (by["2026-10"]["revenue"], by["2026-10"]["deals_won"]) == (800_000, 1)
    assert by["2026-11"] == {"month": "2026-11", "label": "Nov", "revenue": 0, "deals_won": 0}
    assert sum(m["revenue"] for m in months) == 1_300_000  # the 2025 deal is outside the window


def test_funnel_is_cumulative_and_leaves_out_lost_deals(client, api):
    build(client, api)
    f = {x["stage"]: x for x in dash(client)["funnel"]}
    assert list(f) == ["new", "qualified", "proposal", "negotiation", "won"]
    won_total = 500_000 + 800_000 + 300_000
    assert f["won"]["value"] == won_total and f["won"]["count"] == 3
    assert f["negotiation"]["value"] == 4_000_000 + won_total
    assert f["proposal"]["value"] == f["negotiation"]["value"]
    assert f["qualified"]["value"] == 2_000_000 + 4_000_000 + won_total
    assert f["new"]["value"] == 7_000_000 + won_total and f["new"]["count"] == 6


def test_marking_a_deal_won_changes_the_figures(client, api):
    org, c, deals = build(client, api)
    n = deals["negotiation"]
    client.post(f"/api/deals/{n['id']}/move", json={"stage": "won", "position": 0})
    d = dash(client)
    assert d["open_value"] == 3_000_000
    assert d["won_this_month"] == 500_000 + 4_000_000 and d["deals_won_this_month"] == 2
    assert d["expected_revenue"] == 50_000 + 300_000
    assert d["recent_activity"][0]["description"] == "Moved from Negotiation to Won"


def test_late_deals_are_counted(client, api):
    org = api.org()
    api.deal(org["id"], stage="proposal", close_date="2026-12-05")  # late
    api.deal(org["id"], stage="proposal", close_date="2026-12-06")  # due today: not late
    api.deal(org["id"], stage="won", close_date="2026-01-01")  # closed: not late
    assert dash(client)["late_deals"] == 1


def test_follow_ups_overdue_upcoming_and_later(client, api):
    org = api.org()
    c = api.contact(org["id"])
    d = api.deal(org["id"], name="Deal")
    over = api.activity(contact_id=c["id"], description="overdue", follow_up_date="2026-12-01")
    today = api.activity(deal_id=d["id"], description="today", follow_up_date="2026-12-06")
    api.activity(deal_id=d["id"], description="day 7", follow_up_date="2026-12-13")
    api.activity(deal_id=d["id"], description="day 8", follow_up_date="2026-12-14")
    api.activity(contact_id=c["id"], description="done", follow_up_date="2026-12-02", done=True)
    api.activity(contact_id=c["id"], description="no follow-up")
    x = dash(client)
    assert [a["description"] for a in x["overdue"]] == ["overdue"]
    assert [a["description"] for a in x["upcoming"]] == ["today", "day 7"]
    assert x["upcoming"][0]["subject_name"] == "Deal" and x["overdue"][0]["subject_kind"] == "contact"
    client.patch(f"/api/activities/{over['id']}", json={"done": True})
    client.patch(f"/api/activities/{today['id']}", json={"done": True})
    x = dash(client)
    assert x["overdue"] == [] and [a["description"] for a in x["upcoming"]] == ["day 7"]
    api.activity(contact_id=c["id"], description="new one", follow_up_date="2026-12-07")
    assert "new one" in [a["description"] for a in dash(client)["upcoming"]]


def test_recent_activity_is_the_latest_ten_including_stage_changes(client, api):
    org = api.org()
    d = api.deal(org["id"], stage="new")
    for i in range(12):
        api.activity(deal_id=d["id"], description=f"n{i}", occurred_at=f"2026-11-{i + 1:02d}")
    client.post(f"/api/deals/{d['id']}/move", json={"stage": "qualified", "position": 0})
    recent = dash(client)["recent_activity"]
    assert len(recent) == 10
    assert recent[0]["type"] == "stage_change" and recent[1]["description"] == "n11"
