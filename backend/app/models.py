from datetime import date, datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base

EMBEDDING_DIM = 768


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String, nullable=False, unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String, nullable=False)

    full_name: Mapped[str] = mapped_column(String, nullable=True)
    organization: Mapped[str] = mapped_column(String, nullable=True)
    phone: Mapped[str] = mapped_column(String, nullable=True)
    default_publication_state: Mapped[str] = mapped_column(String, nullable=True)
    default_publication_district: Mapped[str] = mapped_column(String, nullable=True)

    is_email_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    email_verification_code: Mapped[str] = mapped_column(String, nullable=True)
    email_verification_code_expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)

    password_reset_code: Mapped[str] = mapped_column(String, nullable=True)
    password_reset_code_expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)

    # Not self-service -- there's no signup checkbox or API to grant this to yourself. Only ever
    # set via a direct DB update (see README), which is the point: it's a real access boundary.
    is_admin: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Title(Base):
    """A registered, pending, or rejected periodical title.

    status='registered' rows come from the original PRGI CSV ingest, or an app submission an
    admin approved. status='pending' rows are submissions awaiting admin review; they block later
    submissions the same way registered titles do. status='rejected' rows are submissions an admin
    turned down -- kept as a record, but excluded from blocking future submissions.
    """

    __tablename__ = "titles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)

    title: Mapped[str] = mapped_column(String, nullable=False)
    normalized_title: Mapped[str] = mapped_column(String, nullable=False, index=True)
    soundex_code: Mapped[str] = mapped_column(String, nullable=False, index=True)
    metaphone_code: Mapped[str] = mapped_column(String, nullable=False, index=True)

    language: Mapped[str] = mapped_column(String, nullable=True)
    periodicity: Mapped[str] = mapped_column(String, nullable=True)
    publisher: Mapped[str] = mapped_column(String, nullable=True)
    owner: Mapped[str] = mapped_column(String, nullable=True)
    publication_state: Mapped[str] = mapped_column(String, nullable=True)
    publication_district: Mapped[str] = mapped_column(String, nullable=True)

    registration_number: Mapped[str] = mapped_column(String, nullable=True)
    registration_date: Mapped[date] = mapped_column(Date, nullable=True)

    status: Mapped[str] = mapped_column(String, nullable=False, default="registered", index=True)

    embedding: Mapped[list[float]] = mapped_column(Vector(EMBEDDING_DIM), nullable=True)

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)

    # When this row was added to our system (date+time). For the original CSV-ingested
    # 'registered' rows this is just the ingest run time, not historically meaningful -- use
    # registration_date for those. For 'pending' rows (submitted through this app) this is the
    # real submission timestamp.
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
