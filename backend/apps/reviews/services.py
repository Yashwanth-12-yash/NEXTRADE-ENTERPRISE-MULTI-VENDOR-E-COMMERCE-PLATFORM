POSITIVE_WORDS = {
    "amazing", "awesome", "excellent", "great", "love", "loved", "perfect",
    "fantastic", "fast", "smooth", "premium", "sturdy", "reliable", "worth",
    "recommend", "happy", "best", "clean", "sleek", "durable", "superb",
    "comfortable", "bright", "crisp", "responsive", "value", "impressed",
}

NEGATIVE_WORDS = {
    "bad", "poor", "terrible", "worst", "broken", "defective", "slow",
    "cheap", "disappointed", "awful", "hate", "useless", "damaged", "late",
    "overpriced", "noisy", "fragile", "fail", "failed", "missing", "fake",
    "uncomfortable", "horrible", "issue", "problem", "refund",
}


def analyze_review_sentiment(text: str, rating: int):
    """Local lexicon + rating hybrid sentiment classifier (no external API required)."""
    tokens = {w.strip(".,!?()[]{}\"'").lower() for w in (text or "").split()}
    pos_hits = len(tokens & POSITIVE_WORDS)
    neg_hits = len(tokens & NEGATIVE_WORDS)

    base = (rating - 1) / 4.0  # 0.0 to 1.0
    lex_delta = (pos_hits - neg_hits) * 0.08
    score = max(0.0, min(1.0, round(base * 0.75 + 0.25 * 0.5 + lex_delta, 3)))

    if score >= 0.62:
        label = "POSITIVE"
    elif score <= 0.38:
        label = "NEGATIVE"
    else:
        label = "NEUTRAL"
    return label, score
