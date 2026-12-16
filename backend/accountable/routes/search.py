from typing import Any

from fastapi import APIRouter

from accountable import db, search
from accountable.schemas import SearchResults

router = APIRouter(prefix="/api", tags=["search"])


@router.get("/search", response_model=SearchResults)
def find(q: str = "") -> Any:
    with db.read() as conn:
        return search.search(conn, q[:200])
