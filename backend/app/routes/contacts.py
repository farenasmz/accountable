from fastapi import APIRouter, Depends
from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.engine import Connection

from ..db import activities, contacts, deals, organizations
from ..deps import get_conn, insert_row, invalid, not_found
from ..queries import NEWEST_FIRST, activity_select, contact_select
from ..schemas import ActivityOut, ContactIn, ContactOut, DeleteImpact

router = APIRouter(prefix="/contacts", tags=["contacts"])


def _get(conn: Connection, contact_id: int):
    row = conn.execute(contact_select().where(contacts.c.id == contact_id)).mappings().first()
    if not row:
        raise not_found("Contact")
    return row


def _check_org(conn: Connection, org_id: int):
    if not conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first():
        raise invalid("organization_id", "Choose an organization")


def _after_org_change(conn: Connection, contact_id: int, org_id: int):
    """A deal's main contact must work at the deal's organization."""
    conn.execute(
        update(deals)
        .where(
            deals.c.contact_id == contact_id,
            or_(deals.c.organization_id.is_(None), deals.c.organization_id != org_id),
        )
        .values(contact_id=None)
    )


@router.get("", response_model=list[ContactOut])
def list_contacts(conn: Connection = Depends(get_conn)):
    return conn.execute(contact_select().order_by(contacts.c.last_name, contacts.c.first_name)).mappings().all()


@router.post("", response_model=ContactOut, status_code=201)
def create_contact(body: ContactIn, conn: Connection = Depends(get_conn)):
    _check_org(conn, body.organization_id)
    new_id = insert_row(conn, contacts, body.model_dump())
    return _get(conn, new_id)


@router.get("/{contact_id}", response_model=ContactOut)
def get_contact(contact_id: int, conn: Connection = Depends(get_conn)):
    return _get(conn, contact_id)


@router.put("/{contact_id}", response_model=ContactOut)
def update_contact(contact_id: int, body: ContactIn, conn: Connection = Depends(get_conn)):
    _get(conn, contact_id)
    _check_org(conn, body.organization_id)
    conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**body.model_dump()))
    _after_org_change(conn, contact_id, body.organization_id)
    return _get(conn, contact_id)


@router.get("/{contact_id}/delete-impact", response_model=DeleteImpact)
def delete_impact(contact_id: int, conn: Connection = Depends(get_conn)):
    c = _get(conn, contact_id)
    n_act = conn.execute(
        select(func.count()).select_from(activities).where(activities.c.contact_id == contact_id)
    ).scalar_one()
    n_deals = conn.execute(select(func.count()).select_from(deals).where(deals.c.contact_id == contact_id)).scalar_one()
    return DeleteImpact(kind="contact", name=c["name"], activities=n_act, deals=n_deals)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Connection = Depends(get_conn)):
    _get(conn, contact_id)
    conn.execute(delete(activities).where(activities.c.contact_id == contact_id))
    conn.execute(update(deals).where(deals.c.contact_id == contact_id).values(contact_id=None))
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


@router.get("/{contact_id}/timeline", response_model=list[ActivityOut])
def timeline(contact_id: int, conn: Connection = Depends(get_conn)):
    _get(conn, contact_id)
    q = (
        activity_select()
        .where(
            (activities.c.contact_id == contact_id)
            | activities.c.deal_id.in_(select(deals.c.id).where(deals.c.contact_id == contact_id))
        )
        .order_by(*NEWEST_FIRST)
    )
    return conn.execute(q).mappings().all()
