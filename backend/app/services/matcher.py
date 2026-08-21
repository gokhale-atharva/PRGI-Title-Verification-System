import numpy as np
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Title, User
from app.schemas import MatchedTitle, RuleViolationOut, SignalScores, TitleSubmission, VerificationResult
from app.services.candidate_retrieval import find_exact_normalized_match, get_candidates
from app.services.embeddings import embed_title
from app.services.lexical_similarity import edit_distance_similarity, token_overlap_similarity
from app.services.normalize import canonicalize_language, canonicalize_periodicity, normalize_title
from app.services.phonetic import metaphone_code, phonetic_similarity, soundex_code
from app.services.rules_engine import RuleViolation, run_rule_checks

_TOP_MATCHES_RETURNED = 10


def _semantic_similarity(query_embedding: list[float], candidate_embedding: list[float] | None) -> float:
    if candidate_embedding is None:
        return 0.0
    a = np.array(query_embedding)
    b = np.array(candidate_embedding)
    denom = np.linalg.norm(a) * np.linalg.norm(b)
    if denom == 0:
        return 0.0
    return float(np.dot(a, b) / denom)


def _combined_score(phonetic: float, edit: float, token: float, semantic: float) -> float:
    return (
        settings.similarity_weight_phonetic * phonetic
        + settings.similarity_weight_edit_distance * edit
        + settings.similarity_weight_token_overlap * token
        + settings.similarity_weight_semantic * semantic
    )


def verify_title(
    db: Session,
    submission: TitleSubmission,
    current_user: User,
    persist_if_accepted: bool = True,
) -> VerificationResult:
    owner = submission.owner or current_user.full_name
    publisher = submission.publisher or current_user.organization
    publication_state = submission.publication_state or current_user.default_publication_state
    publication_district = submission.publication_district or current_user.default_publication_district

    normalized = normalize_title(submission.title)
    soundex = soundex_code(normalized)
    metaphone = metaphone_code(normalized)
    embedding = embed_title(submission.title)

    candidates = get_candidates(db, normalized, soundex, metaphone, embedding)

    candidate_pairs = [(c.title, c.normalized_title) for c in candidates]
    violations: list[RuleViolation] = run_rule_checks(
        submission.title,
        candidate_pairs,
        lambda text: find_exact_normalized_match(db, text),
    )

    scored: list[tuple[Title, SignalScores]] = []
    for c in candidates:
        phon = phonetic_similarity(normalized, c.normalized_title)
        edit = edit_distance_similarity(normalized, c.normalized_title)
        token = token_overlap_similarity(normalized, c.normalized_title)
        sem = _semantic_similarity(embedding, c.embedding)
        combined = _combined_score(phon, edit, token, sem)
        scored.append((c, SignalScores(phonetic=phon, edit_distance=edit, token_overlap=token, semantic=sem, combined=combined)))

    scored.sort(key=lambda pair: pair[1].combined, reverse=True)

    max_similarity = scored[0][1].combined if scored else 0.0
    max_similarity_percent = round(max_similarity * 100, 2)
    probability = round(max(0.0, 100.0 - max_similarity_percent), 2)

    is_rejected = bool(violations) or probability < settings.verification_probability_reject_threshold
    verdict = "rejected" if is_rejected else "accepted"

    if verdict == "accepted" and persist_if_accepted:
        new_row = Title(
            title=submission.title,
            normalized_title=normalized,
            soundex_code=soundex,
            metaphone_code=metaphone,
            language=canonicalize_language(submission.language),
            periodicity=canonicalize_periodicity(submission.periodicity),
            publisher=publisher,
            owner=owner,
            publication_state=publication_state,
            publication_district=publication_district,
            status="pending",
            embedding=embedding,
            user_id=current_user.id,
        )
        db.add(new_row)
        db.commit()

    top_matches: list[MatchedTitle] = []
    seen_titles: set[str] = set()
    for c, scores in scored:
        if c.normalized_title in seen_titles:
            continue
        seen_titles.add(c.normalized_title)
        top_matches.append(
            MatchedTitle(
                title=c.title,
                status=c.status,
                language=c.language,
                periodicity=c.periodicity,
                registration_date=c.registration_date,
                # Only meaningful for pending (app-submitted) rows -- for CSV-ingested 'registered'
                # rows this column just holds the ingest run time, not a real submission time.
                submitted_at=c.created_at if c.status == "pending" else None,
                scores=scores,
            )
        )
        if len(top_matches) >= _TOP_MATCHES_RETURNED:
            break

    return VerificationResult(
        submitted_title=submission.title,
        verdict=verdict,
        verification_probability=probability,
        max_similarity_percent=max_similarity_percent,
        threshold=settings.verification_probability_reject_threshold,
        rule_violations=[RuleViolationOut(rule=v.rule, reason=v.reason, matched_title=v.matched_title) for v in violations],
        top_matches=top_matches,
    )
