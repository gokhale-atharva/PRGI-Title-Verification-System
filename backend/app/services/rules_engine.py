"""Deterministic rule checks: disallowed words, prefix/suffix additions,
periodicity-modifier tricks, and title-combination tricks.

These are pure functions over strings/token lists (plus an injected DB lookup
callback for the combination check) so they're unit-testable without a
database connection.
"""

from dataclasses import dataclass
from typing import Callable

from app.rules import DISALLOWED_PREFIXES, DISALLOWED_SUFFIXES, DISALLOWED_WORDS
from app.services.normalize import normalize_title, strip_periodicity_modifiers, tokenize


@dataclass
class RuleViolation:
    rule: str
    reason: str
    matched_title: str | None = None


def check_disallowed_words(normalized_title: str) -> RuleViolation | None:
    tokens = {t.upper() for t in tokenize(normalized_title)}
    hit = tokens & DISALLOWED_WORDS
    if hit:
        return RuleViolation(
            rule="disallowed_word",
            reason=f"Title contains disallowed word(s): {', '.join(sorted(hit))}",
        )
    return None


def check_periodicity_modifier(new_normalized: str, existing_normalized: str, existing_title: str) -> RuleViolation | None:
    """Reject if the new title is identical to an existing title except for
    added/removed periodicity words (e.g. 'X Samachar' -> 'Daily X Samachar')."""
    if new_normalized == existing_normalized:
        return None  # handled by exact-duplicate / similarity scoring, not this rule
    stripped_new = strip_periodicity_modifiers(new_normalized)
    stripped_existing = strip_periodicity_modifiers(existing_normalized)
    if stripped_new and stripped_new == stripped_existing and stripped_new != new_normalized:
        return RuleViolation(
            rule="periodicity_modifier",
            reason=(
                f"Title differs from existing title '{existing_title}' only by a "
                "periodicity word (e.g. Daily/Weekly/Monthly); not allowed."
            ),
            matched_title=existing_title,
        )
    return None


def check_prefix_suffix_addition(new_normalized: str, existing_normalized: str, existing_title: str) -> RuleViolation | None:
    """Flag when new title = existing title plus/minus exactly one disallowed
    prefix or suffix word (e.g. 'Hindu' vs 'The Hindu')."""
    new_tokens = tokenize(new_normalized)
    existing_tokens = tokenize(existing_normalized)

    longer, shorter = (new_tokens, existing_tokens) if len(new_tokens) > len(existing_tokens) else (existing_tokens, new_tokens)
    if len(longer) != len(shorter) + 1:
        return None

    disallowed_all = DISALLOWED_PREFIXES | DISALLOWED_SUFFIXES

    if longer[1:] == shorter and longer[0].upper() in disallowed_all:
        extra_word = longer[0]
    elif longer[:-1] == shorter and longer[-1].upper() in disallowed_all:
        extra_word = longer[-1]
    else:
        return None

    return RuleViolation(
        rule="prefix_suffix",
        reason=(
            f"Title differs from existing title '{existing_title}' only by the "
            f"common word '{extra_word}'; too close to be distinct."
        ),
        matched_title=existing_title,
    )


def check_combination(
    new_normalized: str,
    title_exists_fn: Callable[[str], str | None],
) -> RuleViolation | None:
    """Reject if the new title is exactly two existing titles concatenated in
    order (e.g. 'Hindu' + 'Indian Express' -> 'Hindu Indian Express').

    title_exists_fn(normalized_text) should return the original-cased existing
    title if an exact normalized match exists in the DB, else None.
    """
    tokens = tokenize(new_normalized)
    if len(tokens) < 2:
        return None

    for split in range(1, len(tokens)):
        left = " ".join(tokens[:split])
        right = " ".join(tokens[split:])
        left_match = title_exists_fn(left)
        right_match = title_exists_fn(right)
        if left_match and right_match:
            return RuleViolation(
                rule="combination",
                reason=(
                    f"Title appears to combine two existing titles: "
                    f"'{left_match}' + '{right_match}'."
                ),
                matched_title=f"{left_match} + {right_match}",
            )
    return None


def run_rule_checks(
    raw_title: str,
    candidate_titles: list[tuple[str, str]],
    title_exists_fn: Callable[[str], str | None],
) -> list[RuleViolation]:
    """candidate_titles: list of (original_title, normalized_title) pulled
    from the candidate shortlist, checked for prefix/suffix and periodicity
    tricks. Disallowed-word and combination checks don't need candidates."""
    new_normalized = normalize_title(raw_title)
    violations: list[RuleViolation] = []

    word_violation = check_disallowed_words(new_normalized)
    if word_violation:
        violations.append(word_violation)

    combo_violation = check_combination(new_normalized, title_exists_fn)
    if combo_violation:
        violations.append(combo_violation)

    seen_normalized_candidates: set[str] = set()
    for existing_title, existing_normalized in candidate_titles:
        if existing_normalized in seen_normalized_candidates:
            continue
        seen_normalized_candidates.add(existing_normalized)

        periodicity_violation = check_periodicity_modifier(new_normalized, existing_normalized, existing_title)
        if periodicity_violation:
            violations.append(periodicity_violation)

        prefix_suffix_violation = check_prefix_suffix_addition(new_normalized, existing_normalized, existing_title)
        if prefix_suffix_violation:
            violations.append(prefix_suffix_violation)

    return violations
