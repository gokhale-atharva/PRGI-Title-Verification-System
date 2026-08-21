from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import User
from app.schemas import (
    EmailVerifyRequest,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    ResetPasswordRequest,
    Token,
    UserLogin,
    UserOut,
    UserProfileUpdate,
    UserSignup,
)
from app.services.auth import (
    EMAIL_VERIFICATION_CODE_TTL_MINUTES,
    PASSWORD_RESET_CODE_TTL_MINUTES,
    create_access_token,
    generate_verification_code,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signup", response_model=Token, status_code=status.HTTP_201_CREATED)
def signup(payload: UserSignup, db: Session = Depends(get_db)) -> Token:
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

    verification_code = generate_verification_code()
    user = User(
        email=payload.email.lower(),
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name,
        organization=payload.organization,
        phone=payload.phone,
        default_publication_state=payload.default_publication_state,
        default_publication_district=payload.default_publication_district,
        email_verification_code=verification_code,
        email_verification_code_expires_at=datetime.now(timezone.utc)
        + timedelta(minutes=EMAIL_VERIFICATION_CODE_TTL_MINUTES),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    return Token(
        access_token=create_access_token(user.id),
        user=UserOut.model_validate(user),
        dev_verification_code=verification_code,
    )


@router.post("/login", response_model=Token)
def login(payload: UserLogin, db: Session = Depends(get_db)) -> Token:
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password")

    return Token(access_token=create_access_token(user.id), user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(current_user)


@router.patch("/me", response_model=UserOut)
def update_me(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(current_user, field, value)
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.post("/verify-email", response_model=UserOut)
def verify_email(
    payload: EmailVerifyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    if current_user.is_email_verified:
        return UserOut.model_validate(current_user)

    if current_user.email_verification_code is None or current_user.email_verification_code_expires_at is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No verification code pending; request a new one")

    if datetime.now(timezone.utc) > current_user.email_verification_code_expires_at:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Verification code expired; request a new one")

    if payload.code != current_user.email_verification_code:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Incorrect verification code")

    current_user.is_email_verified = True
    current_user.email_verification_code = None
    current_user.email_verification_code_expires_at = None
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.post("/resend-verification", response_model=Token)
def resend_verification(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Token:
    if current_user.is_email_verified:
        return Token(access_token=create_access_token(current_user.id), user=UserOut.model_validate(current_user))

    verification_code = generate_verification_code()
    current_user.email_verification_code = verification_code
    current_user.email_verification_code_expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=EMAIL_VERIFICATION_CODE_TTL_MINUTES
    )
    db.commit()
    db.refresh(current_user)

    return Token(
        access_token=create_access_token(current_user.id),
        user=UserOut.model_validate(current_user),
        dev_verification_code=verification_code,
    )


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)) -> ForgotPasswordResponse:
    generic_detail = "If that email is registered, a reset code has been issued."
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if user is None:
        return ForgotPasswordResponse(detail=generic_detail)

    reset_code = generate_verification_code()
    user.password_reset_code = reset_code
    user.password_reset_code_expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=PASSWORD_RESET_CODE_TTL_MINUTES
    )
    db.commit()

    return ForgotPasswordResponse(detail=generic_detail, dev_reset_code=reset_code)


@router.post("/reset-password", response_model=Token)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)) -> Token:
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    code_valid = (
        user is not None
        and user.password_reset_code is not None
        and user.password_reset_code_expires_at is not None
        and payload.code == user.password_reset_code
        and datetime.now(timezone.utc) <= user.password_reset_code_expires_at
    )
    if not code_valid:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset code")

    assert user is not None
    user.hashed_password = hash_password(payload.new_password)
    user.password_reset_code = None
    user.password_reset_code_expires_at = None
    db.commit()
    db.refresh(user)

    return Token(access_token=create_access_token(user.id), user=UserOut.model_validate(user))
