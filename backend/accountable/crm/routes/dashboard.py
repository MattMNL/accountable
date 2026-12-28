from typing import Any

from fastapi import APIRouter

from accountable import db
from accountable.crm import dashboard
from accountable.crm.schemas import Dashboard

router = APIRouter(prefix="/api", tags=["dashboard"])


@router.get("/dashboard", response_model=Dashboard)
def get_dashboard() -> Any:
    with db.read() as conn:
        return dashboard.dashboard(conn)
