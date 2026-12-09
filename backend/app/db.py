import os
from pathlib import Path

from sqlalchemy import (
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    Boolean,
    create_engine,
    event,
    func,
)
from sqlalchemy.engine import Engine

metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("created_at", DateTime, nullable=False, server_default=func.now()),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("first_name", String, nullable=False),
    Column("last_name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    # Null only after the organization is deleted; the API requires it on create and update.
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", String, nullable=False),
    Column("created_at", DateTime, nullable=False, server_default=func.now()),
    Index("ix_contacts_organization_id", "organization_id"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("stage", String, nullable=False),
    Column("value", Integer, nullable=False),  # US cents
    Column("probability", Integer, nullable=False),  # 0-100
    Column("close_date", Date),
    Column("position", Integer, nullable=False),  # order within its stage column
    Column("created_at", DateTime, nullable=False, server_default=func.now()),
    Index("ix_deals_organization_id", "organization_id"),
    Index("ix_deals_contact_id", "contact_id"),
    Index("ix_deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),  # note, call, email, stage_change
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE")),
    Column("description", Text, nullable=False),
    Column("occurred_at", Date, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    Column("created_at", DateTime, nullable=False, server_default=func.now()),
    CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name="ck_activity_one_subject"),
    Index("ix_activities_contact_id", "contact_id"),
    Index("ix_activities_deal_id", "deal_id"),
    Index("ix_activities_follow_up", "follow_up_date", "done"),
    Index("ix_activities_occurred_at", "occurred_at"),
)


def default_db_path() -> Path:
    env = os.environ.get("ACCOUNTABLE_DB")
    if env:
        return Path(env)
    return Path(__file__).resolve().parents[2] / "data" / "accountable.db"


def make_engine(path: Path | str | None = None) -> Engine:
    path = Path(path) if path else default_db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _pragmas(dbapi_conn, _record):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    return engine


def init_db(engine: Engine, *, seed_if_new: bool = True) -> bool:
    """Create tables. Fills a brand-new database with sample data. Returns True if it was new."""
    database = engine.url.database
    is_new = database is None or not Path(database).exists() or Path(database).stat().st_size == 0
    metadata.create_all(engine)
    if is_new and seed_if_new:
        from .seed import seed

        seed(engine)
    return is_new
