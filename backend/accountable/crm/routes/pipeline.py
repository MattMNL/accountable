from typing import Any

from fastapi import APIRouter

from accountable import db
from accountable.crm import pipeline
from accountable.crm.schemas import Pipeline

router = APIRouter(prefix="/api", tags=["pipeline"])


@router.get("/pipeline", response_model=Pipeline)
def get_pipeline() -> Any:
    with db.read() as conn:
        return pipeline.pipeline(conn)
