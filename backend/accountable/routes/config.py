from typing import Any

from fastapi import APIRouter

from accountable import settings
from accountable.schemas import ConfigOut

router = APIRouter(prefix="/api", tags=["config"])


@router.get("/config", response_model=ConfigOut)
def get_config() -> Any:
    """The one route open while signed out (Decision 31): the sign-in screen needs it to find
    Supabase. It holds only what the browser shows anyway: the mode, the project's address and
    its publishable key.
    """
    current = settings.get()
    return {"mode": current.mode, "supabase_url": current.supabase_url, "publishable_key": current.publishable_key}
