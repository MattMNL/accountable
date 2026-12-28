from typing import Any

from fastapi import APIRouter

from accountable import db
from accountable.auth import CurrentUser
from accountable.company import company_settings
from accountable.company.schemas import SettingsOut, SettingsUpdate
from accountable.schemas import changes

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("", response_model=SettingsOut)
def read() -> Any:
    with db.read() as conn:
        return company_settings.get_settings(conn)


@router.patch("", response_model=SettingsOut)
def edit(body: SettingsUpdate, user: CurrentUser) -> Any:
    with db.transaction() as conn:
        company_settings.update_settings(conn, changes(body), by=user.id)
        return company_settings.get_settings(conn)
