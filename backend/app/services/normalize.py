import json
import re
from pathlib import Path

_RULES_DIR = Path(__file__).resolve().parent.parent / "rules"

with open(_RULES_DIR / "periodicity_terms.json", encoding="utf-8") as f:
    _PERIODICITY_RULES = json.load(f)

CANONICAL_PERIODICITY_VARIANTS: dict[str, str] = _PERIODICITY_RULES["canonical_variants"]
PERIODICITY_TITLE_MODIFIER_WORDS: set[str] = set(_PERIODICITY_RULES["title_modifier_words"])

_WHITESPACE_RE = re.compile(r"\s+")
_PUNCTUATION_RE = re.compile(r"[^\w\s]", re.UNICODE)


def normalize_title(title: str) -> str:
    """Lowercase, strip punctuation, collapse whitespace -- the canonical form
    used for indexing/comparison. Does not remove periodicity or prefix/suffix
    words; that's handled separately since it's rule-specific."""
    text = title.strip().lower()
    text = _PUNCTUATION_RE.sub(" ", text)
    text = _WHITESPACE_RE.sub(" ", text).strip()
    return text


def tokenize(normalized_title: str) -> list[str]:
    return normalized_title.split()


def canonicalize_language(language: str | None) -> str:
    if not language:
        return "unspecified"
    parts = [p.strip().title() for p in language.split(",") if p.strip()]
    return ", ".join(sorted(set(parts)))


def canonicalize_periodicity(periodicity: str | None) -> str:
    if periodicity is None:
        return "unspecified"
    key = periodicity.strip().lower()
    return CANONICAL_PERIODICITY_VARIANTS.get(key, "other")


def strip_periodicity_modifiers(normalized_title: str) -> str:
    """Remove periodicity indicator words (daily/weekly/dainik/...) from a
    normalized title, used to detect 'existing title + periodicity word'
    tricks. Returns the remaining text with whitespace collapsed."""
    tokens = [t for t in tokenize(normalized_title) if t.upper() not in PERIODICITY_TITLE_MODIFIER_WORDS]
    return " ".join(tokens)
