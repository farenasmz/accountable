from typing import Iterator

from fastapi import HTTPException, Request
from sqlalchemy import Table, insert
from sqlalchemy.engine import Connection


def get_conn(request: Request) -> Iterator[Connection]:
    """One transaction per request: committed on success, rolled back on error."""
    with request.app.state.engine.begin() as conn:
        yield conn


def invalid(field: str, message: str) -> HTTPException:
    """A 422 shaped like FastAPI's own validation errors, so the UI treats both the same."""
    return HTTPException(422, detail=[{"loc": ["body", field], "msg": message, "type": "value_error"}])


def not_found(kind: str) -> HTTPException:
    return HTTPException(404, detail=f"{kind} not found")


def insert_row(conn: Connection, table: Table, values: dict) -> int:
    """Inserts a row and returns its new id."""
    key = conn.execute(insert(table).values(**values)).inserted_primary_key
    if key is None:
        raise RuntimeError(f"No id came back after inserting into {table.name}")
    return int(key[0])
