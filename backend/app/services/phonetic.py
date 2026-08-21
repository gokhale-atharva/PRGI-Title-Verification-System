import jellyfish


def soundex_code(text: str) -> str:
    """Soundex per space-joined word, concatenated -- keeps multi-word titles
    comparable without collapsing distinct words into one code."""
    words = text.split()
    if not words:
        return ""
    return " ".join(jellyfish.soundex(w) for w in words)


def metaphone_code(text: str) -> str:
    words = text.split()
    if not words:
        return ""
    return " ".join(jellyfish.metaphone(w) for w in words)


def phonetic_similarity(a: str, b: str) -> float:
    """0..1 score: fraction of words whose Soundex OR Metaphone code matches,
    averaged over the two encodings. Order-sensitive by word position."""
    a_words, b_words = a.split(), b.split()
    if not a_words or not b_words:
        return 0.0

    a_soundex = [jellyfish.soundex(w) for w in a_words]
    b_soundex = [jellyfish.soundex(w) for w in b_words]
    a_metaphone = [jellyfish.metaphone(w) for w in a_words]
    b_metaphone = [jellyfish.metaphone(w) for w in b_words]

    n = min(len(a_words), len(b_words))
    if n == 0:
        return 0.0

    soundex_matches = sum(1 for i in range(n) if a_soundex[i] == b_soundex[i])
    metaphone_matches = sum(1 for i in range(n) if a_metaphone[i] == b_metaphone[i])

    denom = max(len(a_words), len(b_words))
    return ((soundex_matches / denom) + (metaphone_matches / denom)) / 2
