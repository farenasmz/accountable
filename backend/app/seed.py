"""Sample data, created relative to a given "today" so follow-ups are always due soon or
overdue and late deals are always late.

    npm run seed          resets the database to the sample data
    npm run seed:empty    empties the database
"""

import argparse
import random
from datetime import date, timedelta
from typing import Any

from sqlalchemy import delete, insert, text
from sqlalchemy.engine import Engine

from .clock import today as get_today
from .db import activities, contacts, deals, make_engine, metadata, organizations
from .rules import OPEN_STAGES, STAGE_PROBABILITY, STAGES, stage_change_text

ORGS = [
    ("Northwind Systems", "Software", "northwindsystems.com"),
    ("Cobalt Analytics", "Software", "cobaltanalytics.io"),
    ("Juniper Cloud", "Software", "junipercloud.com"),
    ("Orbit Labs", "Software", "orbitlabs.dev"),
    ("Alder Health", "Healthcare", "alderhealth.org"),
    ("Cobalt Dental", "Healthcare", "cobaltdental.com"),
    ("Meridian Clinics", "Healthcare", "meridianclinics.com"),
    ("Willow Pediatrics", "Healthcare", "willowpediatrics.com"),
    ("Redwood Logistics", "Logistics", "redwoodlogistics.com"),
    ("Harborline Freight", "Logistics", "harborlinefreight.com"),
    ("Summit Transport", "Logistics", "summittransport.com"),
    ("Keystone Fleet", "Logistics", "keystonefleet.com"),
    ("Harbor Coffee Co.", "Food and beverage", "harborcoffee.com"),
    ("Juniper Bistro", "Food and beverage", "juniperbistro.com"),
    ("Summit Foods", "Food and beverage", "summitfoods.com"),
    ("Maple & Rye Bakery", "Food and beverage", "maplerye.com"),
    ("Ledger & Finch", "Professional services", "ledgerfinch.com"),
    ("Brightline Advisory", "Professional services", "brightlineadvisory.com"),
    ("Thornton Legal", "Professional services", "thorntonlegal.com"),
    ("Pine Street Accounting", "Professional services", "pinestreetacct.com"),
    ("Greenfield Supply", "Retail and wholesale", "greenfieldsupply.com"),
    ("Bluebird Outfitters", "Retail and wholesale", "bluebirdoutfitters.com"),
    ("Atlas Wholesale", "Retail and wholesale", "atlaswholesale.com"),
    ("Copper Kettle Home", "Retail and wholesale", "copperkettlehome.com"),
    ("Lantern Goods", "Retail and wholesale", "lanterngoods.com"),
]
FIRST = [
    "Priya",
    "Daniel",
    "Maria",
    "James",
    "Aisha",
    "Tom",
    "Elena",
    "Marcus",
    "Sofia",
    "Ben",
    "Hannah",
    "Omar",
    "Grace",
    "Luis",
    "Nina",
    "Victor",
    "Chloe",
    "Ravi",
    "Julia",
    "Ethan",
    "Fatima",
    "Oliver",
    "Mei",
    "Carlos",
    "Ingrid",
    "Samuel",
    "Leila",
    "Noah",
    "Zoe",
    "Andre",
]
LAST = [
    "Nair",
    "Okafor",
    "Silva",
    "Brennan",
    "Haddad",
    "Kowalski",
    "Reyes",
    "Lindqvist",
    "Patel",
    "Whitaker",
    "Moreau",
    "Tanaka",
    "Abara",
    "Fischer",
    "Castillo",
    "Novak",
    "Ellis",
    "Rahman",
    "Dubois",
    "Sullivan",
    "Park",
    "Mendez",
    "Hughes",
    "Bianchi",
    "Olsen",
    "Khan",
    "Murray",
    "Adeyemi",
    "Vargas",
    "Chen",
]
TITLES = [
    "Operations Manager",
    "Owner",
    "Finance Director",
    "IT Manager",
    "Head of Procurement",
    "General Manager",
    "Office Manager",
    "Marketing Lead",
    "Chief Operating Officer",
    "Practice Manager",
    "Purchasing Agent",
    "Managing Partner",
    "Customer Success Lead",
    "Warehouse Supervisor",
]
DEAL_NAMES = [
    "Website rebuild",
    "Fleet tracking pilot",
    "Staff training",
    "Inventory system",
    "Annual support plan",
    "Data migration",
    "Billing platform",
    "Practice software",
    "Mobile ordering app",
    "Warehouse automation",
    "CRM rollout",
    "Support contract",
    "Analytics dashboard",
    "Training package",
    "Payroll integration",
    "Kiosk install",
    "Point of sale upgrade",
    "Booking portal",
    "Route planning tool",
    "Compliance audit",
    "Cloud migration",
    "Customer portal",
    "Loyalty program",
    "Cold storage monitoring",
    "Scheduling software",
    "Supplier portal",
    "Reporting suite",
    "Email campaign setup",
    "Network refresh",
    "Document management",
    "Onboarding workflow",
    "E-commerce launch",
    "Maintenance agreement",
    "Stock forecasting",
    "Telehealth setup",
    "Delivery app",
    "Accounting automation",
    "Security review",
    "Brand refresh",
    "Equipment lease",
]
NOTES = [
    "Prefers email over phone",
    "Decision needs sign-off from the owner",
    "Budget confirmed for this quarter",
    "Asked for a reference customer",
    "Wants a fixed price",
    "Uses a competitor today, contract ends in spring",
    "Interested in a phased rollout",
    "Sent an introduction to their finance lead",
]
DESC = {
    "note": [
        "Prefers invoices in two parts",
        "Board meets next month, decision after that",
        "Budget approved for this year",
        "Wants a phased rollout",
        "Main concern is the migration time",
        "Asked about training for new staff",
        "Compared us with two other suppliers",
        "Will decide after the next quarter close",
    ],
    "call": [
        "Intro call, interested in a demo",
        "Call about pricing and timing",
        "Left voicemail",
        "Checked in after the demo",
        "Walked through the proposal",
        "Call about contract scope",
        "Discussed rollout plan",
        "Quick call to confirm the next step",
    ],
    "email": [
        "Sent the revised quote",
        "Sent a case study",
        "Sent the contract draft",
        "Shared the project timeline",
        "Sent meeting notes",
        "Replied to questions about support",
        "Sent pricing options",
        "Followed up on the proposal",
    ],
}
FOLLOW_UPS = {
    "note": ["Confirm the board date", "Review the budget"],
    "call": ["Call back about pricing", "Check in after the demo", "Call to confirm the start date"],
    "email": ["Send the contract draft", "Send the revised quote", "Send the updated timeline"],
}
BASE_STAGE_COUNTS = {"new": 5, "qualified": 5, "proposal": 4, "negotiation": 4, "won": 17, "lost": 5}
# Won deals: one in each of the last 12 months, and five more in busier months.
EXTRA_WON_MONTHS = [0, 2, 5, 7, 9]


def _month_back(d: date, k: int) -> date:
    y, m = d.year, d.month - k
    while m <= 0:
        y, m = y - 1, m + 12
    return date(y, m, 1)


def _days_in_month(first: date) -> int:
    nxt = date(first.year + (first.month == 12), first.month % 12 + 1, 1)
    return (nxt - first).days


def _clear_rows(conn) -> None:
    for table in (activities, deals, contacts, organizations):
        conn.execute(delete(table))
    # Start ids from 1 again, as a brand-new database would
    has_sequence = conn.execute(text("SELECT name FROM sqlite_master WHERE name = 'sqlite_sequence'")).first()
    if has_sequence:
        conn.execute(text("DELETE FROM sqlite_sequence"))


def _clear(engine: Engine) -> None:
    with engine.begin() as conn:
        _clear_rows(conn)


Row = dict[str, Any]
ACTIVITY_TYPES = ["note", "call", "email"]


def _make_organizations(rng: random.Random, scale: int) -> list[Row]:
    rows: list[Row] = []
    for i in range(25 * scale):
        name, industry, domain = ORGS[i % 25]
        if i >= 25:
            name = f"{name} {i // 25 + 1}"
        rows.append(
            {
                "id": i + 1,
                "name": name,
                "industry": industry,
                "website": f"https://www.{domain}",
                "notes": rng.choice(NOTES) if rng.random() < 0.5 else None,
                "domain": domain,
            }
        )
    return rows


def _make_contacts(rng: random.Random, scale: int, org_rows: list[Row]) -> list[Row]:
    rows: list[Row] = []
    for i in range(120 * scale):
        org = org_rows[i % len(org_rows)]
        first, last = rng.choice(FIRST), rng.choice(LAST)
        rows.append(
            {
                "id": i + 1,
                "first_name": first,
                "last_name": last,
                "email": f"{first}.{last}@{org['domain']}".lower(),
                "phone": f"+1 (555) {rng.randint(100, 999)}-{rng.randint(1000, 9999)}",
                "job_title": rng.choice(TITLES),
                "organization_id": org["id"],
                "status": "lead",
            }
        )
    return rows


def _won_close_date(rng: random.Random, today: date, won_index: int, scale: int) -> date:
    k = won_index % 12 if won_index < 12 * scale else EXTRA_WON_MONTHS[(won_index - 12 * scale) % 5]
    first = _month_back(today, k)
    if k != 0:
        return first + timedelta(days=rng.randint(2, _days_in_month(first) - 2))
    if won_index == 0:
        return max(first, today - timedelta(days=2))
    return first + timedelta(days=rng.randint(0, today.day - 1))


def _deal_name(i: int) -> str:
    name = DEAL_NAMES[i % len(DEAL_NAMES)]
    return f"{name} {i // len(DEAL_NAMES) + 1}" if i >= len(DEAL_NAMES) else name


def _deal_probability(rng: random.Random, stage: str) -> int:
    probability = STAGE_PROBABILITY[stage]
    if stage in ("qualified", "proposal") and rng.random() < 0.25:
        probability += 10  # set by hand, kept until the stage changes
    return probability


def _make_deals(rng: random.Random, scale: int, today: date, org_rows: list[Row], contact_rows: list[Row]) -> list[Row]:
    by_org: dict[int, list[Row]] = {}
    for c in contact_rows:
        by_org.setdefault(c["organization_id"], []).append(c)

    stage_list = [s for s in STAGES for _ in range(BASE_STAGE_COUNTS[s] * scale)]
    rows: list[Row] = []
    won_i = open_i = 0
    late_left = 5 * scale
    for i, stage in enumerate(stage_list):
        org = org_rows[(i * 7) % len(org_rows)]
        contact = rng.choice(by_org[org["id"]])
        if stage == "won":
            close = _won_close_date(rng, today, won_i, scale)
            won_i += 1
        elif stage == "lost":
            close = today - timedelta(days=rng.randint(10, 300))
        else:
            if late_left > 0 and open_i % 3 == 0:
                close = today - timedelta(days=rng.randint(3, 40))
                late_left -= 1
            else:
                close = today + timedelta(days=rng.randint(5, 95))
            open_i += 1
        probability = _deal_probability(rng, stage)
        rows.append(
            {
                "id": i + 1,
                "name": _deal_name(i),
                "organization_id": org["id"],
                "contact_id": contact["id"],
                "stage": stage,
                "value": rng.randrange(8000, 96000, 500) * 100,
                "probability": probability,
                "close_date": close,
            }
        )
    _number_positions(rows)
    return rows


def _number_positions(deal_rows: list[Row]) -> None:
    counters: dict[str, int] = {}
    for d in deal_rows:
        d["position"] = counters.get(d["stage"], 0)
        counters[d["stage"]] = d["position"] + 1


def _assign_statuses(rng: random.Random, contact_rows: list[Row], deal_rows: list[Row]) -> None:
    """Main contacts of won deals are customers, the rest are mixed."""
    customers = {d["contact_id"] for d in deal_rows if d["stage"] == "won"}
    for c in contact_rows:
        c["status"] = (
            "customer"
            if c["id"] in customers
            else rng.choices(["lead", "qualified", "customer"], weights=[40, 35, 25])[0]
        )


class _ActivityLog:
    """Collects activity rows, never dated after today."""

    def __init__(self, rng: random.Random, today: date) -> None:
        self.rng = rng
        self.today = today
        self.rows: list[Row] = []

    def add(
        self,
        kind: str,
        *,
        when: date,
        contact: int | None = None,
        deal: int | None = None,
        description: str | None = None,
        follow_up: date | None = None,
        done: bool = False,
    ) -> None:
        self.rows.append(
            {
                "type": kind,
                "contact_id": contact,
                "deal_id": deal,
                "description": description or self.rng.choice(DESC[kind]),
                "occurred_at": min(when, self.today),
                "follow_up_date": follow_up,
                "done": done,
            }
        )

    def random_kind(self, weights: list[int]) -> str:
        return self.rng.choices(ACTIVITY_TYPES, weights=weights)[0]


def _stage_path(rng: random.Random, stage: str) -> list[str]:
    if stage == "lost":
        return STAGES[: rng.randint(0, 3) + 1] + ["lost"]
    return STAGES[: STAGES.index(stage) + 1]


def _stage_history(rng: random.Random, path: list[str], end: date) -> list[tuple[date, str, str]]:
    """The stage changes that led to the last stage, newest first, spaced a few days apart."""
    when = end
    history = []
    for step in range(len(path) - 1, 0, -1):
        history.append((when, path[step - 1], path[step]))
        when -= timedelta(days=rng.randint(5, 25))
    return history


def _log_deal_activities(log: _ActivityLog, deal: Row) -> None:
    rng, today = log.rng, log.today
    stage = deal["stage"]
    path = _stage_path(rng, stage)
    end = deal["close_date"] if stage in ("won", "lost") else today - timedelta(days=rng.randint(0, 25))
    end = min(end, today)
    history = _stage_history(rng, path, end)
    for when, old, new in history:
        log.add("stage_change", deal=deal["id"], when=when, description=stage_change_text(old, new))
    first_date = history[-1][0] if history else end
    hi = min(today, end + timedelta(days=3))
    lo = min(first_date - timedelta(days=10), hi)
    for _ in range(rng.randint(2, 4)):
        kind = log.random_kind([40, 30, 30])
        log.add(kind, deal=deal["id"], when=lo + timedelta(days=rng.randint(0, max((hi - lo).days, 0))))


def _log_contact_activities(log: _ActivityLog, contact: Row) -> None:
    for _ in range(log.rng.randint(1, 3)):
        kind = log.random_kind([40, 30, 30])
        log.add(kind, contact=contact["id"], when=log.today - timedelta(days=log.rng.randint(0, 180)))


def _follow_up_plan(rng: random.Random, scale: int) -> list[tuple[int, bool]]:
    """Days from today and whether done: overdue, due this week (including today and day 7), later, and some done."""
    return (
        [(-rng.randint(1, 14), False) for _ in range(6 * scale)]
        + [(0, False), (7, False)]
        + [(rng.randint(1, 6), False) for _ in range(4 * scale)]
        + [(rng.randint(9, 30), False) for _ in range(5 * scale)]
        + [(-rng.randint(2, 40), True) for _ in range(12 * scale)]
    )


def _log_follow_ups(log: _ActivityLog, scale: int, contact_rows: list[Row], deal_rows: list[Row]) -> None:
    rng, today = log.rng, log.today
    open_deals = [d for d in deal_rows if d["stage"] in OPEN_STAGES]
    for offset, done in _follow_up_plan(rng, scale):
        kind = log.random_kind([20, 40, 40])
        follow = today + timedelta(days=offset)
        when = follow - timedelta(days=rng.randint(2, 12)) if offset < 0 else today - timedelta(days=rng.randint(1, 12))
        text = rng.choice(FOLLOW_UPS[kind])
        if rng.random() < 0.65:
            subject: dict[str, int | None] = {"deal": rng.choice(open_deals)["id"]}
        else:
            subject = {"contact": rng.choice(contact_rows)["id"]}
        log.add(kind, when=when, description=text, follow_up=follow, done=done, **subject)


def _make_activities(
    rng: random.Random, scale: int, today: date, contact_rows: list[Row], deal_rows: list[Row]
) -> list[Row]:
    log = _ActivityLog(rng, today)
    for d in deal_rows:
        _log_deal_activities(log, d)
    for c in contact_rows:
        _log_contact_activities(log, c)
    _log_follow_ups(log, scale, contact_rows, deal_rows)
    return log.rows


def seed(engine: Engine, *, today: date | None = None, empty: bool = False, scale: int = 1) -> None:
    """Resets the database. `scale` multiplies the amount of data (used for speed checks)."""
    today = today or get_today()
    rng = random.Random(2026)
    metadata.create_all(engine)
    if empty:
        _clear(engine)
        return

    org_rows = _make_organizations(rng, scale)
    contact_rows = _make_contacts(rng, scale, org_rows)
    deal_rows = _make_deals(rng, scale, today, org_rows, contact_rows)
    _assign_statuses(rng, contact_rows, deal_rows)
    activity_rows = _make_activities(rng, scale, today, contact_rows, deal_rows)

    # Clearing and refilling happen in one transaction, so a running server never sees a half-reset database
    with engine.begin() as conn:
        _clear_rows(conn)
        conn.execute(insert(organizations), [{k: v for k, v in o.items() if k != "domain"} for o in org_rows])
        conn.execute(insert(contacts), contact_rows)
        conn.execute(insert(deals), deal_rows)
        conn.execute(insert(activities), activity_rows)


def main() -> None:
    parser = argparse.ArgumentParser(description="Reset the Accountable database.")
    parser.add_argument(
        "--empty", action="store_true", help="empty the database instead of filling it with sample data"
    )
    parser.add_argument("--scale", type=int, default=1, help="multiply the amount of sample data (for speed checks)")
    args = parser.parse_args()
    engine = make_engine()
    seed(engine, empty=args.empty, scale=args.scale)
    print(f"Database at {engine.url.database} is now {'empty' if args.empty else 'the sample data'}.")


if __name__ == "__main__":
    main()
