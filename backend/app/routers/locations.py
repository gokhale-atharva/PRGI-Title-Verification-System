from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Title

router = APIRouter(prefix="/locations", tags=["locations"])


@router.get("/districts", response_model=list[str])
def get_districts(state: str, db: Session = Depends(get_db)) -> list[str]:
    """Distinct districts already on record for a given publication state, pulled straight from
    the loaded PRGI data so the list always matches what actually exists in the database rather
    than a separately-maintained (and inevitably stale) district dataset."""
    rows = (
        db.query(Title.publication_district)
        .filter(func.lower(Title.publication_state) == state.strip().lower())
        .filter(Title.publication_district.isnot(None))
        .filter(Title.publication_district != "")
        .distinct()
        .order_by(Title.publication_district)
        .all()
    )
    return [r[0] for r in rows]
