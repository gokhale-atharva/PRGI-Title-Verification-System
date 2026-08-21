from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import User
from app.schemas import TitleSubmission, VerificationResult
from app.services.auth import get_current_user
from app.services.matcher import verify_title

router = APIRouter()


@router.post("/verify-title", response_model=VerificationResult)
def verify_title_endpoint(
    submission: TitleSubmission,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> VerificationResult:
    return verify_title(db, submission, current_user)
