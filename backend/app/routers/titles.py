from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Title, User
from app.schemas import MyTitleOut, PendingTitleOut
from app.services.auth import get_current_user, require_admin

router = APIRouter()


@router.get("/titles/mine", response_model=list[MyTitleOut])
def my_titles(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Title]:
    return (
        db.query(Title)
        .filter(Title.user_id == current_user.id)
        .order_by(Title.id.desc())
        .all()
    )


@router.get("/titles/search")
def search_titles(q: str, limit: int = 20, db: Session = Depends(get_db)):
    rows = (
        db.query(Title)
        .order_by(func.similarity(Title.normalized_title, q.lower()).desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": r.id,
            "title": r.title,
            "status": r.status,
            "language": r.language,
            "periodicity": r.periodicity,
            "publication_state": r.publication_state,
        }
        for r in rows
    ]


@router.get("/titles/pending", response_model=list[PendingTitleOut])
def pending_titles(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> list[PendingTitleOut]:
    rows = (
        db.query(Title, User.email)
        .outerjoin(User, Title.user_id == User.id)
        .filter(Title.status == "pending")
        .order_by(Title.id.desc())
        .all()
    )
    return [
        PendingTitleOut(
            id=t.id,
            title=t.title,
            language=t.language,
            periodicity=t.periodicity,
            publication_state=t.publication_state,
            publication_district=t.publication_district,
            owner=t.owner,
            publisher=t.publisher,
            created_at=t.created_at,
            submitter_email=submitter_email,
        )
        for t, submitter_email in rows
    ]


@router.post("/titles/{title_id}/approve")
def approve_title(
    title_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    row = db.get(Title, title_id)
    if not row or row.status != "pending":
        raise HTTPException(status_code=404, detail="No pending title with that id")
    row.status = "registered"
    db.commit()
    return {"id": row.id, "status": row.status}


@router.post("/titles/{title_id}/reject")
def reject_title(
    title_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    row = db.get(Title, title_id)
    if not row or row.status != "pending":
        raise HTTPException(status_code=404, detail="No pending title with that id")
    row.status = "rejected"
    db.commit()
    return {"id": row.id, "status": row.status}
