"""The Accountable API: its startup, error replies and routers."""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse

from accountable import db
from accountable.errors import Duplicate, FieldErrors, NotFound
from accountable.routes import activities as activity_routes
from accountable.routes import contacts as contact_routes
from accountable.routes import dashboard as dashboard_routes
from accountable.routes import deals as deal_routes
from accountable.routes import meta as meta_routes
from accountable.routes import organizations as organization_routes
from accountable.routes import pipeline as pipeline_routes
from accountable.routes import search as search_routes
from accountable.schemas import validation_errors


def prepare_database() -> bool:
    """Create the database, and fill a new one with the sample data (DATA-2).

    Returns True when the database was new.
    """
    is_new = not db.db_path().exists()
    db.create_all()
    if is_new:
        from accountable.seed.generator import load_sample_data

        with db.transaction() as conn:
            load_sample_data(conn, size="normal")
    return is_new


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    prepare_database()
    yield
    db.reset_engine()


async def not_found(_request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, NotFound)
    return JSONResponse(status_code=404, content={"detail": f"{exc.kind} not found."})


async def duplicate(_request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, Duplicate)
    existing = {"kind": exc.kind, "id": exc.record_id, "name": exc.name}
    return JSONResponse(
        status_code=409,
        content={
            "errors": {exc.field: exc.message},
            "duplicate": {**existing, "field": exc.field, "message": exc.message},
        },
    )


async def field_errors(_request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, FieldErrors)
    return JSONResponse(status_code=422, content={"errors": exc.errors})


async def request_invalid(_request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RequestValidationError)
    return JSONResponse(status_code=422, content={"errors": validation_errors(exc.errors())})


# The names this computer reaches the app by. A request for any other name is refused, so a web
# page that points its own name at 127.0.0.1 (DNS rebinding) can't read or change the data (GEN-4).
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]


def create_app() -> FastAPI:
    app = FastAPI(title="Accountable", lifespan=lifespan)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=ALLOWED_HOSTS)
    app.add_exception_handler(NotFound, not_found)
    app.add_exception_handler(Duplicate, duplicate)
    app.add_exception_handler(FieldErrors, field_errors)
    app.add_exception_handler(RequestValidationError, request_invalid)
    routers = [
        meta_routes.router,
        organization_routes.router,
        contact_routes.router,
        deal_routes.router,
        activity_routes.router,
        pipeline_routes.router,
        dashboard_routes.router,
        search_routes.router,
    ]
    for router in routers:
        app.include_router(router)
    return app


app = create_app()
