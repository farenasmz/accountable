from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.engine import Connection

from ..clock import today as get_today
from ..db import activities, deals
from ..deps import get_conn
from ..queries import NEWEST_FIRST, activity_select
from ..rules import OPEN_STAGES, STAGE_LABELS, is_late

router = APIRouter(tags=["dashboard"])

FUNNEL_STAGES = [*OPEN_STAGES, "won"]


def month_starts(today: date, n: int = 12) -> list[date]:
    """First day of each of the last n months, oldest first, ending with the current month."""
    y, m = today.year, today.month
    out = []
    for _ in range(n):
        out.append(date(y, m, 1))
        m -= 1
        if m == 0:
            y, m = y - 1, 12
    return out[::-1]


def _row(a) -> dict:
    return dict(a)


@router.get("/dashboard")
def dashboard(conn: Connection = Depends(get_conn)):
    today = get_today()
    all_deals = conn.execute(select(deals)).mappings().all()
    open_deals = [d for d in all_deals if d["stage"] in OPEN_STAGES]

    this_month = date(today.year, today.month, 1)
    won = [d for d in all_deals if d["stage"] == "won"]

    def in_month(d, start: date) -> bool:
        cd = d["close_date"]
        return cd is not None and (cd.year, cd.month) == (start.year, start.month)

    months = [
        {
            "month": start.strftime("%Y-%m"),
            "label": start.strftime("%b"),
            "revenue": sum(d["value"] for d in won if in_month(d, start)),
            "deals_won": sum(1 for d in won if in_month(d, start)),
        }
        for start in month_starts(today)
    ]

    # Funnel: cumulative. A deal counts at every open stage up to its own, and at Won if won.
    # Lost deals are left out because the data doesn't record how far they got.
    funnel = []
    for i, stage in enumerate(FUNNEL_STAGES):
        reached = [d for d in all_deals if d["stage"] in FUNNEL_STAGES and FUNNEL_STAGES.index(d["stage"]) >= i]
        funnel.append(
            {
                "stage": stage,
                "label": STAGE_LABELS[stage],
                "count": len(reached),
                "value": sum(d["value"] for d in reached),
            }
        )

    horizon = today + timedelta(days=7)
    pending = (
        activity_select()
        .where(
            activities.c.follow_up_date.isnot(None),
            activities.c.done.is_(False),
            activities.c.type != "stage_change",
            activities.c.follow_up_date <= horizon,
        )
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    follow_ups = [_row(a) for a in conn.execute(pending).mappings()]
    overdue = [a for a in follow_ups if a["follow_up_date"] < today]
    upcoming = [a for a in follow_ups if a["follow_up_date"] >= today]

    recent = [_row(a) for a in conn.execute(activity_select().order_by(*NEWEST_FIRST).limit(10)).mappings()]

    return {
        "today": today,
        "open_deals": len(open_deals),
        "open_value": sum(d["value"] for d in open_deals),
        "expected_revenue": round(sum(d["value"] * d["probability"] / 100 for d in open_deals)),
        "late_deals": sum(1 for d in open_deals if is_late(d["stage"], d["close_date"], today)),
        "won_this_month": sum(d["value"] for d in won if in_month(d, this_month)),
        "deals_won_this_month": sum(1 for d in won if in_month(d, this_month)),
        "months": months,
        "funnel": funnel,
        "overdue": overdue,
        "upcoming": upcoming,
        "recent_activity": recent,
    }
