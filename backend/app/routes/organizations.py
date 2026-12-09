from fastapi import APIRouter, Depends
from sqlalchemy import delete, func, select, update
from sqlalchemy.engine import Connection

from ..db import activities, contacts, deals, organizations
from ..deps import get_conn, insert_row, not_found
from ..queries import NEWEST_FIRST, activity_select
from ..schemas import ActivityOut, DeleteImpact, OrganizationIn, OrganizationOut

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _list_select():
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("n")).group_by(contacts.c.organization_id).subquery()
    )
    deal_counts = select(deals.c.organization_id, func.count().label("n")).group_by(deals.c.organization_id).subquery()
    return select(
        organizations,
        func.coalesce(contact_counts.c.n, 0).label("contact_count"),
        func.coalesce(deal_counts.c.n, 0).label("deal_count"),
    ).select_from(
        organizations.outerjoin(contact_counts, contact_counts.c.organization_id == organizations.c.id).outerjoin(
            deal_counts, deal_counts.c.organization_id == organizations.c.id
        )
    )


def _get(conn: Connection, org_id: int):
    row = conn.execute(_list_select().where(organizations.c.id == org_id)).mappings().first()
    if not row:
        raise not_found("Organization")
    return row


@router.get("", response_model=list[OrganizationOut])
def list_organizations(conn: Connection = Depends(get_conn)):
    return conn.execute(_list_select().order_by(organizations.c.name)).mappings().all()


@router.post("", response_model=OrganizationOut, status_code=201)
def create_organization(body: OrganizationIn, conn: Connection = Depends(get_conn)):
    new_id = insert_row(conn, organizations, body.model_dump())
    return _get(conn, new_id)


@router.get("/{org_id}", response_model=OrganizationOut)
def get_organization(org_id: int, conn: Connection = Depends(get_conn)):
    return _get(conn, org_id)


@router.put("/{org_id}", response_model=OrganizationOut)
def update_organization(org_id: int, body: OrganizationIn, conn: Connection = Depends(get_conn)):
    _get(conn, org_id)
    conn.execute(update(organizations).where(organizations.c.id == org_id).values(**body.model_dump()))
    return _get(conn, org_id)


@router.get("/{org_id}/delete-impact", response_model=DeleteImpact)
def delete_impact(org_id: int, conn: Connection = Depends(get_conn)):
    org = _get(conn, org_id)
    return DeleteImpact(kind="organization", name=org["name"], contacts=org["contact_count"], deals=org["deal_count"])


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int, conn: Connection = Depends(get_conn)):
    _get(conn, org_id)
    # Contacts and deals are kept, with no organization.
    conn.execute(update(contacts).where(contacts.c.organization_id == org_id).values(organization_id=None))
    conn.execute(update(deals).where(deals.c.organization_id == org_id).values(organization_id=None))
    conn.execute(delete(organizations).where(organizations.c.id == org_id))


@router.get("/{org_id}/timeline", response_model=list[ActivityOut])
def timeline(org_id: int, conn: Connection = Depends(get_conn)):
    _get(conn, org_id)
    q = (
        activity_select()
        .where(
            activities.c.contact_id.in_(select(contacts.c.id).where(contacts.c.organization_id == org_id))
            | activities.c.deal_id.in_(select(deals.c.id).where(deals.c.organization_id == org_id))
        )
        .order_by(*NEWEST_FIRST)
    )
    return conn.execute(q).mappings().all()
