from rapidfuzz import fuzz


def edit_distance_similarity(a: str, b: str) -> float:
    """0..1 score using token-sort ratio -- robust to word-order differences
    (e.g. 'Express Indian' vs 'Indian Express') while still penalizing
    character-level spelling drift."""
    return fuzz.token_sort_ratio(a, b) / 100.0


def token_overlap_similarity(a: str, b: str) -> float:
    """Jaccard similarity over word sets -- catches partial word overlap that
    edit distance can miss on longer titles."""
    a_tokens, b_tokens = set(a.split()), set(b.split())
    if not a_tokens or not b_tokens:
        return 0.0
    intersection = a_tokens & b_tokens
    union = a_tokens | b_tokens
    return len(intersection) / len(union)
