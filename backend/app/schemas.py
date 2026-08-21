import re
from datetime import date, datetime

from pydantic import BaseModel, EmailStr, Field, ValidationInfo, field_validator

_SPECIAL_CHARS = set("!@#$%^&*()_+-=[]{}|;:,.<>?/~`\"'\\")


def _validate_password_strength(password: str) -> str:
    missing = []
    if len(password) < 8:
        missing.append("at least 8 characters")
    if not re.search(r"[A-Z]", password):
        missing.append("an uppercase letter")
    if not re.search(r"[a-z]", password):
        missing.append("a lowercase letter")
    if not re.search(r"[0-9]", password):
        missing.append("a number")
    if not any(c in _SPECIAL_CHARS for c in password):
        missing.append("a special character")
    if missing:
        raise ValueError(f"Password must contain {', '.join(missing)}")
    return password


class UserSignup(BaseModel):
    email: EmailStr
    password: str = Field(..., max_length=200)
    full_name: str | None = None
    organization: str | None = None
    phone: str | None = None
    default_publication_state: str | None = None
    default_publication_district: str | None = None

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        return _validate_password_strength(v)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserProfileUpdate(BaseModel):
    full_name: str | None = None
    organization: str | None = None
    phone: str | None = None
    default_publication_state: str | None = None
    default_publication_district: str | None = None


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str | None
    organization: str | None
    phone: str | None
    default_publication_state: str | None
    default_publication_district: str | None
    is_email_verified: bool
    is_admin: bool
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
    # Dev-mode convenience only: the verification code is returned directly here instead of being
    # emailed, since no real email-sending service is configured. Never populated on /auth/login.
    dev_verification_code: str | None = None


class EmailVerifyRequest(BaseModel):
    code: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ForgotPasswordResponse(BaseModel):
    detail: str
    # Dev-mode convenience only: the reset code is returned directly here instead of being emailed,
    # since no real email-sending service is configured. Populated only when the email is registered,
    # but the response shape/detail message is identical either way so this endpoint can't be used
    # to enumerate which emails have accounts.
    dev_reset_code: str | None = None


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str
    new_password: str = Field(..., max_length=200)

    @field_validator("new_password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        return _validate_password_strength(v)


class MyTitleOut(BaseModel):
    id: int
    title: str
    status: str
    language: str | None
    periodicity: str | None
    registration_date: date | None
    created_at: datetime

    class Config:
        from_attributes = True


class PendingTitleOut(BaseModel):
    id: int
    title: str
    language: str | None
    periodicity: str | None
    publication_state: str | None
    publication_district: str | None
    owner: str | None
    publisher: str | None
    created_at: datetime
    submitter_email: str | None


class TitleSubmission(BaseModel):
    title: str = Field(..., min_length=1, max_length=300)
    language: str = Field(..., min_length=1)
    periodicity: str = Field(..., min_length=1)
    owner: str | None = None
    publisher: str | None = None
    publication_state: str | None = None
    publication_district: str | None = None

    @field_validator("publication_district")
    @classmethod
    def district_requires_state(cls, district: str | None, info: ValidationInfo) -> str | None:
        if district and not info.data.get("publication_state"):
            raise ValueError("publication_district requires publication_state to be set")
        return district


class SignalScores(BaseModel):
    phonetic: float
    edit_distance: float
    token_overlap: float
    semantic: float
    combined: float


class MatchedTitle(BaseModel):
    title: str
    status: str
    language: str | None
    periodicity: str | None
    registration_date: date | None
    submitted_at: datetime | None
    scores: SignalScores


class RuleViolationOut(BaseModel):
    rule: str
    reason: str
    matched_title: str | None = None


class VerificationResult(BaseModel):
    submitted_title: str
    verdict: str  # "accepted" | "rejected"
    verification_probability: float
    max_similarity_percent: float
    # The probability threshold below which a title is rejected -- surfaced so the frontend can
    # mark the actual cutoff (e.g. on a gauge) instead of hardcoding a value that could drift out
    # of sync with the real backend setting.
    threshold: float
    rule_violations: list[RuleViolationOut]
    top_matches: list[MatchedTitle]
