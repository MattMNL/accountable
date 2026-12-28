from fastapi import APIRouter

from accountable.crm import meta

router = APIRouter(prefix="/api", tags=["meta"])


@router.get("/meta")
def get_meta() -> dict[str, object]:
    return meta.as_dict()
