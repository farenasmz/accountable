def column(client, stage):
    deals = [d for d in client.get("/api/deals").json() if d["stage"] == stage]
    return [(d["name"], d["position"]) for d in sorted(deals, key=lambda d: d["position"])]


def setup_column(api, stage="qualified", names=("A", "B", "C")):
    org = api.org()
    return org, [api.deal(org["id"], name=n, stage=stage) for n in names]


def move(client, deal, stage, position):
    r = client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "position": position})
    assert r.status_code == 200, r.text


def test_new_deals_are_added_at_the_bottom(client, api):
    setup_column(api)
    assert column(client, "qualified") == [("A", 0), ("B", 1), ("C", 2)]


def test_drop_in_the_middle_of_another_column(client, api):
    org, (a, b, c) = setup_column(api)
    x = api.deal(org["id"], name="X", stage="new")
    move(client, x, "qualified", 1)
    assert column(client, "qualified") == [("A", 0), ("X", 1), ("B", 2), ("C", 3)]
    assert column(client, "new") == []


def test_drop_at_top_and_bottom(client, api):
    org, (a, b, c) = setup_column(api)
    x = api.deal(org["id"], name="X", stage="new")
    y = api.deal(org["id"], name="Y", stage="new")
    move(client, x, "qualified", 0)
    move(client, y, "qualified", 99)
    assert column(client, "qualified") == [("X", 0), ("A", 1), ("B", 2), ("C", 3), ("Y", 4)]


def test_drop_into_an_empty_column(client, api):
    org, (a, b, c) = setup_column(api)
    move(client, b, "negotiation", 0)
    assert column(client, "negotiation") == [("B", 0)]
    assert column(client, "qualified") == [("A", 0), ("C", 1)]  # no gap left behind


def test_moving_within_a_column_changes_only_the_order(client, api):
    org, (a, b, c) = setup_column(api)
    move(client, c, "qualified", 0)
    assert column(client, "qualified") == [("C", 0), ("A", 1), ("B", 2)]
    move(client, c, "qualified", 1)
    assert column(client, "qualified") == [("A", 0), ("C", 1), ("B", 2)]
    deals = {d["name"]: d for d in client.get("/api/deals").json()}
    assert all(d["stage"] == "qualified" and d["probability"] == 15 for d in deals.values())


def test_order_persists_across_requests(client, api):
    org, (a, b, c) = setup_column(api)
    move(client, a, "qualified", 2)
    first = column(client, "qualified")
    assert column(client, "qualified") == first == [("B", 0), ("C", 1), ("A", 2)]


def test_positions_stay_dense_after_deleting_and_editing_stage(client, api):
    org, (a, b, c) = setup_column(api)
    client.delete(f"/api/deals/{b['id']}")
    assert column(client, "qualified") == [("A", 0), ("C", 1)]
    body = {"name": "A", "organization_id": org["id"], "stage": "proposal", "value": a["value"]}
    client.put(f"/api/deals/{a['id']}", json=body)
    assert column(client, "qualified") == [("C", 0)]
    assert column(client, "proposal") == [("A", 0)]
