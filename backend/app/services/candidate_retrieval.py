from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Title


def get_candidates(
    db: Session,
    normalized_title: str,
    soundex: str,
    metaphone: str,
    embedding: list[float] | None,
    shortlist_size: int = settings.candidate_shortlist_size,
) -> list[Title]:
    """Merge three retrieval strategies into one shortlist so full scoring
    never has to run against the whole titles table:
      1. trigram similarity on normalized_title (pg_trgm, catches spelling drift)
      2. exact phonetic code match (catches sound-alike spelling variants)
      3. embedding nearest-neighbor (pgvector, catches cross-language/semantic matches)
    """
    per_strategy_limit = max(shortlist_size // 2, 20)
    candidates: dict[int, Title] = {}

    trigram_rows = (
        db.query(Title)
        .filter(Title.status.in_(["registered", "pending"]))
        .order_by(func.similarity(Title.normalized_title, normalized_title).desc())
        .limit(per_strategy_limit)
        .all()
    )
    for row in trigram_rows:
        candidates[row.id] = row

    phonetic_rows = (
        db.query(Title)
        .filter(Title.status.in_(["registered", "pending"]))
        .filter(or_(Title.soundex_code == soundex, Title.metaphone_code == metaphone))
        .limit(per_strategy_limit)
        .all()
    )
    for row in phonetic_rows:
        candidates[row.id] = row

    if embedding is not None:
        semantic_rows = (
            db.query(Title)
            .filter(Title.status.in_(["registered", "pending"]))
            .filter(Title.embedding.isnot(None))
            .order_by(Title.embedding.cosine_distance(embedding))
            .limit(per_strategy_limit)
            .all()
        )
        for row in semantic_rows:
            candidates[row.id] = row

    return list(candidates.values())[:shortlist_size]


def find_exact_normalized_match(db: Session, normalized_text: str) -> str | None:
    """Used by the combination-of-titles rule check: does an existing title
    (registered or pending) normalize to exactly this text?"""
    if not normalized_text:
        return None
    row = (
        db.query(Title)
        .filter(Title.status.in_(["registered", "pending"]))
        .filter(Title.normalized_title == normalized_text)
        .first()
    )
    return row.title if row else None
