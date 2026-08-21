import json
from pathlib import Path

_RULES_DIR = Path(__file__).resolve().parent

with open(_RULES_DIR / "disallowed_words.json", encoding="utf-8") as f:
    DISALLOWED_WORDS: set[str] = {w.upper() for w in json.load(f)["words"]}

with open(_RULES_DIR / "prefix_suffix.json", encoding="utf-8") as f:
    _prefix_suffix = json.load(f)
    DISALLOWED_PREFIXES: set[str] = {w.upper() for w in _prefix_suffix["prefixes"]}
    DISALLOWED_SUFFIXES: set[str] = {w.upper() for w in _prefix_suffix["suffixes"]}
