from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, FastAPI

from .db import init_db, make_engine
from .routes import activities, contacts, dashboard, deals, organizations


def create_app(db_path: Path | str | None = None, *, seed_new: bool = True) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.engine = make_engine(db_path)
        init_db(app.state.engine, seed_if_new=seed_new)
        yield
        app.state.engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    api = APIRouter(prefix="/api")

    @api.get("/health")
    def health() -> dict:
        return {"status": "ok"}

    for module in (organizations, contacts, deals, activities, dashboard):
        api.include_router(module.router)
    app.include_router(api)
    return app


app = create_app()
