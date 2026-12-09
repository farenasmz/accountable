from fastapi import APIRouter, Depends
from sqlalchemy import delete, func, insert, select, update
from sqlalchemy.engine import Connection

from ..clock import today
from ..db import activities, contacts, deals, organizations
from ..deps import get_conn, insert_row, invalid, not_found
from ..queries import NEWEST_FIRST, activity_select, deal_select
from ..rules import STAGE_PROBABILITY, stage_change_text
from ..schemas import ActivityOut, DealIn, DealOut, DeleteImpact, MoveIn

router = APIRouter(prefix="/deals", tags=["deals"])


def _get(conn: Connection, deal_id: int):
    row = conn.execute(deal_select().where(deals.c.id == deal_id)).mappings().first()
    if not row:
        raise not_found("Deal")
    return row


def _column_ids(conn: Connection, stage: str, exclude: int | None = None) -> list[int]:
    q = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    ids = [r[0] for r in conn.execute(q)]
    return [i for i in ids if i != exclude]


def _write_positions(conn: Connection, ids: list[int]):
    for pos, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=pos))


def _validate_links(conn: Connection, org_id: int, contact_id: int | None, *, keep_contact: int | None = None):
    """Returns the contact id to store. Raises 422 for an unknown organization or a contact
    from another organization. A contact that came with the old organization is dropped."""
    if not conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first():
        raise invalid("organization_id", "Choose an organization")
    if contact_id is None:
        return None
    contact_org = conn.execute(select(contacts.c.organization_id).where(contacts.c.id == contact_id)).first()
    if contact_org is None:
        raise invalid("contact_id", "Contact not found")
    if contact_org[0] != org_id:
        if keep_contact is not None and contact_id == keep_contact:
            return None  # the organization changed, so the old main contact is cleared
        raise invalid("contact_id", "The main contact must work at the deal's organization")
    return contact_id


def _stage_change(conn: Connection, deal, new_stage: str, contact_id: int | None) -> dict:
    """Applies the rules for a deal entering a new stage. Returns column updates."""
    changes: dict = {"stage": new_stage, "probability": STAGE_PROBABILITY[new_stage]}
    if new_stage in ("won", "lost"):
        changes["close_date"] = today()
    if new_stage == "won" and contact_id is not None:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id, contacts.c.status != "customer")
            .values(status="customer")
        )
    conn.execute(
        insert(activities).values(
            type="stage_change",
            deal_id=deal["id"],
            description=stage_change_text(deal["stage"], new_stage),
            occurred_at=today(),
            done=False,
        )
    )
    return changes


@router.get("", response_model=list[DealOut])
def list_deals(conn: Connection = Depends(get_conn)):
    return conn.execute(deal_select().order_by(deals.c.stage, deals.c.position, deals.c.id)).mappings().all()


@router.post("", response_model=DealOut, status_code=201)
def create_deal(body: DealIn, conn: Connection = Depends(get_conn)):
    contact_id = _validate_links(conn, body.organization_id, body.contact_id)
    values = body.model_dump()
    values["contact_id"] = contact_id
    if values["probability"] is None:
        values["probability"] = STAGE_PROBABILITY[body.stage]
    # A deal created straight into Won or Lost follows the same closing rules as one moved there.
    if body.stage in ("won", "lost") and values["close_date"] is None:
        values["close_date"] = today()
    if body.stage == "won" and contact_id is not None:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id, contacts.c.status != "customer")
            .values(status="customer")
        )
    values["position"] = len(_column_ids(conn, body.stage))
    new_id = insert_row(conn, deals, values)
    return _get(conn, new_id)


@router.get("/{deal_id}", response_model=DealOut)
def get_deal(deal_id: int, conn: Connection = Depends(get_conn)):
    return _get(conn, deal_id)


@router.put("/{deal_id}", response_model=DealOut)
def update_deal(deal_id: int, body: DealIn, conn: Connection = Depends(get_conn)):
    deal = _get(conn, deal_id)
    contact_id = _validate_links(conn, body.organization_id, body.contact_id, keep_contact=deal["contact_id"])
    values = body.model_dump()
    values["contact_id"] = contact_id
    if body.stage != deal["stage"]:
        values.update(_stage_change(conn, deal, body.stage, contact_id))
        values["position"] = len(_column_ids(conn, body.stage, exclude=deal_id))
    else:
        # A probability set by hand is kept until the stage changes.
        values["probability"] = body.probability if body.probability is not None else deal["probability"]
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    if body.stage != deal["stage"]:
        _write_positions(conn, _column_ids(conn, deal["stage"]))
    return _get(conn, deal_id)


@router.post("/{deal_id}/move", response_model=DealOut)
def move_deal(deal_id: int, body: MoveIn, conn: Connection = Depends(get_conn)):
    """Drop a card at `position` (0 = top) in the `stage` column."""
    deal = _get(conn, deal_id)
    if body.stage != deal["stage"]:
        changes = _stage_change(conn, deal, body.stage, deal["contact_id"])
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**changes))
    ids = _column_ids(conn, body.stage, exclude=deal_id)
    ids.insert(min(body.position, len(ids)), deal_id)
    _write_positions(conn, ids)
    if body.stage != deal["stage"]:
        _write_positions(conn, _column_ids(conn, deal["stage"]))
    return _get(conn, deal_id)


@router.get("/{deal_id}/delete-impact", response_model=DeleteImpact)
def delete_impact(deal_id: int, conn: Connection = Depends(get_conn)):
    deal = _get(conn, deal_id)
    n = conn.execute(select(func.count()).select_from(activities).where(activities.c.deal_id == deal_id)).scalar_one()
    return DeleteImpact(kind="deal", name=deal["name"], activities=n)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Connection = Depends(get_conn)):
    deal = _get(conn, deal_id)
    conn.execute(delete(activities).where(activities.c.deal_id == deal_id))
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    _write_positions(conn, _column_ids(conn, deal["stage"]))


@router.get("/{deal_id}/timeline", response_model=list[ActivityOut])
def timeline(deal_id: int, conn: Connection = Depends(get_conn)):
    _get(conn, deal_id)
    q = activity_select().where(activities.c.deal_id == deal_id).order_by(*NEWEST_FIRST)
    return conn.execute(q).mappings().all()
