"""Shared select statements that join in names for display."""

from sqlalchemy import case, func, select

from .db import activities, contacts, deals, organizations

_c = contacts.alias("c")
_d = deals.alias("d")
_corg = organizations.alias("corg")
_dorg = organizations.alias("dorg")


def activity_select():
    return select(
        activities,
        case((activities.c.deal_id.isnot(None), "deal"), else_="contact").label("subject_kind"),
        func.coalesce(activities.c.deal_id, activities.c.contact_id).label("subject_id"),
        func.coalesce(_d.c.name, _c.c.first_name + " " + _c.c.last_name).label("subject_name"),
        func.coalesce(_d.c.organization_id, _c.c.organization_id).label("organization_id"),
        func.coalesce(_dorg.c.name, _corg.c.name).label("organization_name"),
    ).select_from(
        activities.outerjoin(_c, _c.c.id == activities.c.contact_id)
        .outerjoin(_d, _d.c.id == activities.c.deal_id)
        .outerjoin(_corg, _corg.c.id == _c.c.organization_id)
        .outerjoin(_dorg, _dorg.c.id == _d.c.organization_id)
    )


NEWEST_FIRST = (activities.c.occurred_at.desc(), activities.c.id.desc())


def contact_select():
    return select(
        contacts,
        (contacts.c.first_name + " " + contacts.c.last_name).label("name"),
        organizations.c.name.label("organization_name"),
    ).select_from(contacts.outerjoin(organizations, organizations.c.id == contacts.c.organization_id))


def deal_select():
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        (contacts.c.first_name + " " + contacts.c.last_name).label("contact_name"),
    ).select_from(
        deals.outerjoin(organizations, organizations.c.id == deals.c.organization_id).outerjoin(
            contacts, contacts.c.id == deals.c.contact_id
        )
    )
