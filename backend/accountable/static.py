"""Serves the built frontend from `frontend/dist`, as `npm start` and Render run the app
(Decision 36). In development Vite serves it instead, and this does nothing until it's built.

The assets are served as files. Any other page address that isn't found gets `index.html`, so
React Router can draw it, and a refresh on /deals/12 works. Nothing under /api or /auth is ever
answered with the page, nor is a missing asset: an address there that isn't found stays a 404.
"""

import os
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import HTTPException
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.types import Scope

from accountable.db import REPO_ROOT

DIST = REPO_ROOT / "frontend" / "dist"
NOT_PAGES = ("/api", "/auth", "/assets")


class Assets(StaticFiles):
    """The built files, which browsers keep for a year: a file's name changes with its content."""

    def file_response(
        self, full_path: str | os.PathLike[str], stat_result: os.stat_result, scope: Scope, status_code: int = 200
    ) -> Response:
        response = super().file_response(full_path, stat_result, scope, status_code)
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        return response


def is_page_address(request: Request) -> bool:
    path = request.url.path
    is_reserved = any(path == prefix or path.startswith(prefix + "/") for prefix in NOT_PAGES)
    return request.method in ("GET", "HEAD") and not is_reserved


def mount(app: FastAPI, folder: Path | None = None) -> bool:
    """Serves the built frontend if it's there, from `frontend/dist` unless another folder is
    given. Returns whether it is.
    """
    folder = folder or DIST
    index = folder / "index.html"
    if not index.is_file():
        return False
    if (folder / "assets").is_dir():
        app.mount("/assets", Assets(directory=folder / "assets"), name="assets")

    async def not_found(request: Request, exc: Exception) -> Response:
        if is_page_address(request):
            # The page is asked for again after each release, so it always names the new assets.
            return FileResponse(index, headers={"Cache-Control": "no-cache"})
        detail = exc.detail if isinstance(exc, HTTPException | StarletteHTTPException) else "Not Found"
        return JSONResponse(status_code=404, content={"detail": detail})

    app.add_exception_handler(404, not_found)
    return True
