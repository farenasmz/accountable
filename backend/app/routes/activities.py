from fastapi import APIRouter, Depends
from sqlalchemy import delete, select, update
from sqlalchemy.engine import Connection

from ..db import activities, contacts, deals
from ..deps import get_conn, insert_row, invalid, not_found
from ..queries import NEWEST_FIRST, activity_select
from ..schemas import ActivityIn, ActivityOut, ActivityUpdate, DoneIn

router = APIRouter(prefix="/activities", tags=["activities"])


def _get(conn: Connection, activity_id: int):
    row = conn.execute(activity_select().where(activities.c.id == activity_id)).mappings().first()
    if not row:
        raise not_found("Activity")
    return row


def _editable(conn: Connection, activity_id: int):
    row = _get(conn, activity_id)
    if row["type"] == "stage_change":
        raise invalid("type", "Stage changes are recorded automatically and can't be changed")
    return row


def _check_follow_up(a):
    if a.follow_up_date is None and a.done:
        raise invalid("done", "Only an activity with a follow-up date can be marked done")


@router.get("", response_model=list[ActivityOut])
def list_activities(conn: Connection = Depends(get_conn)):
    return conn.execute(activity_select().order_by(*NEWEST_FIRST)).mappings().all()


@router.post("", response_model=ActivityOut, status_code=201)
def create_activity(body: ActivityIn, conn: Connection = Depends(get_conn)):
    if (
        body.contact_id is not None
        and not conn.execute(select(contacts.c.id).where(contacts.c.id == body.contact_id)).first()
    ):
        raise invalid("contact_id", "Contact not found")
    if body.deal_id is not None and not conn.execute(select(deals.c.id).where(deals.c.id == body.deal_id)).first():
        raise invalid("deal_id", "Deal not found")
    _check_follow_up(body)
    new_id = insert_row(conn, activities, body.model_dump())
    return _get(conn, new_id)


@router.get("/{activity_id}", response_model=ActivityOut)
def get_activity(activity_id: int, conn: Connection = Depends(get_conn)):
    return _get(conn, activity_id)


@router.put("/{activity_id}", response_model=ActivityOut)
def update_activity(activity_id: int, body: ActivityUpdate, conn: Connection = Depends(get_conn)):
    _editable(conn, activity_id)
    _check_follow_up(body)
    conn.execute(update(activities).where(activities.c.id == activity_id).values(**body.model_dump()))
    return _get(conn, activity_id)


@router.patch("/{activity_id}", response_model=ActivityOut)
def mark_done(activity_id: int, body: DoneIn, conn: Connection = Depends(get_conn)):
    row = _editable(conn, activity_id)
    if row["follow_up_date"] is None:
        raise invalid("done", "This activity has no follow-up")
    conn.execute(update(activities).where(activities.c.id == activity_id).values(done=body.done))
    return _get(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Connection = Depends(get_conn)):
    _editable(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))
