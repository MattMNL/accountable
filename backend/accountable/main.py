"""The Accountable API: its startup, error replies and routers."""

import ipaddress
import logging
import os
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from typing import Any

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from accountable import auth, db, local_auth, migrations, settings, static
from accountable.company.routes import settings as settings_routes
from accountable.crm.routes import activities as activity_routes
from accountable.crm.routes import contacts as contact_routes
from accountable.crm.routes import dashboard as dashboard_routes
from accountable.crm.routes import deals as deal_routes
from accountable.crm.routes import meta as meta_routes
from accountable.crm.routes import organizations as organization_routes
from accountable.crm.routes import pipeline as pipeline_routes
from accountable.crm.routes import search as search_routes
from accountable.errors import SIGN_IN_UNAVAILABLE, SIGNED_OUT, Duplicate, FieldErrors, NotFound, Problem
from accountable.products import routes as product_routes
from accountable.routes import config as config_routes
from accountable.schemas import validation_errors

log = logging.getLogger("uvicorn.error")


def prepare_database() -> bool:
    """Brings the database up to date, and fills a new one with the sample data (DATA-2).

    Returns True when the database was new.
    """
    is_new = migrations.upgrade()
    if is_new:
        from accountable.seed.data import fill

        with db.transaction() as conn:
            fill(conn)
    return is_new


def start() -> None:
    """Checks the settings, then readies the database. Local mode makes a new key each start (AUTH-6)."""
    current = settings.get()
    if current.is_local:
        local_auth.new_key()
    log.info("Accountable is starting in %s mode, with its data in %s.", current.mode, db.describe())
    prepare_database()


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    try:
        start()
    except settings.SettingsError as error:
        log.error("Accountable can't start: %s", error)
        raise
    yield
    db.reset_engine()


def whole_request(problem: Problem) -> dict[str, Any]:
    """A problem with the whole request: its English words, and its code for the page (Decision 43)."""
    return {"detail": problem.message, "code": problem.for_page()}


def by_field(problems: dict[str, Problem]) -> dict[str, Any]:
    """Problems with a form's fields, the same way."""
    return {
        "errors": {field: problem.message for field, problem in problems.items()},
        "codes": {field: problem.for_page() for field, problem in problems.items()},
    }


async def not_found(_request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, NotFound)
    return JSONResponse(status_code=404, content=whole_request(exc.problem))


async def duplicate(_request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, Duplicate)
    existing = {"kind": exc.kind, "id": exc.record_id, "name": exc.name}
    return JSONResponse(
        status_code=409,
        content={
            **by_field({exc.field: exc.problem}),
            "duplicate": {**existing, "field": exc.field, "message": exc.problem.message},
        },
    )


async def field_errors(_request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, FieldErrors)
    return JSONResponse(status_code=422, content=by_field(exc.problems))


async def request_invalid(_request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RequestValidationError)
    return JSONResponse(status_code=422, content=by_field(validation_errors(exc.errors())))


async def unauthorized(_request: Request, _exc: Exception) -> JSONResponse:
    """AUTH-1: a request without a valid token gets nothing but this."""
    return JSONResponse(status_code=401, content=whole_request(SIGNED_OUT), headers={"WWW-Authenticate": "Bearer"})


async def sign_in_unavailable(_request: Request, _exc: Exception) -> JSONResponse:
    return JSONResponse(status_code=503, content=whole_request(SIGN_IN_UNAVAILABLE))


# The names this computer reaches the app by. A request for any other name is refused, so a web
# page that points its own name at 127.0.0.1 (DNS rebinding) can't read or change the data
# (GEN-4, Decision 21). On Render, the service's own address is added.
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]


def allowed_hosts() -> list[str]:
    render_host = os.environ.get("RENDER_EXTERNAL_HOSTNAME", "").strip()
    return [*ALLOWED_HOSTS, render_host] if render_host else list(ALLOWED_HOSTS)


def is_this_computer(host: str | None) -> bool:
    if host is None:
        return False
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


class ThisComputerOnly:
    """In local mode, anyone who reaches the app is signed in as the test user, so it answers
    only connections from this computer, whatever name they ask for (Decision 30).
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] in ("http", "websocket") and settings.get().is_local:
            client = scope.get("client")
            if not is_this_computer(client[0] if client else None):
                refusal = PlainTextResponse("Local mode answers only this computer.", status_code=403)
                await refusal(scope, receive, send)
                return
        await self.app(scope, receive, send)


def api_routers() -> list[APIRouter]:
    return [
        meta_routes.router,
        organization_routes.router,
        contact_routes.router,
        deal_routes.router,
        activity_routes.router,
        pipeline_routes.router,
        dashboard_routes.router,
        search_routes.router,
        product_routes.router,
        settings_routes.router,
    ]


def create_app() -> FastAPI:
    # Without its address, FastAPI doesn't serve the API's description, nor /docs and /redoc,
    # which are drawn from it: only the config is open while signed out (Decision 31).
    app = FastAPI(title="Accountable", lifespan=lifespan, openapi_url=None)
    app.add_middleware(ThisComputerOnly)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=allowed_hosts())
    app.add_exception_handler(NotFound, not_found)
    app.add_exception_handler(Duplicate, duplicate)
    app.add_exception_handler(FieldErrors, field_errors)
    app.add_exception_handler(RequestValidationError, request_invalid)
    app.add_exception_handler(auth.Unauthorized, unauthorized)
    app.add_exception_handler(auth.SignInUnavailable, sign_in_unavailable)
    # Open while signed out: the config the sign-in screen needs, and local mode's sign-in.
    app.include_router(config_routes.router)
    app.include_router(local_auth.router)
    # Everything else needs a signed-in person (AUTH-1).
    for router in api_routers():
        app.include_router(router, dependencies=[Depends(auth.current_user)])
    static.mount(app)
    return app


app = create_app()
