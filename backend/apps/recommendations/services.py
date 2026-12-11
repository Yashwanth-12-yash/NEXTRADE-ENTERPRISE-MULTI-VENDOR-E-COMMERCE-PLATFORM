import re
from collections import Counter
from decimal import Decimal

from django.conf import settings
from django.db.models import Count, Q

from apps.catalog.models import Product
from apps.orders.models import OrderItem
from apps.recommendations.models import ProductView
from apps.reviews.models import Review
from apps.wishlist.models import WishlistItem

SYNONYM_MAP = {
    "laptop": ["notebook", "ultrabook", "macbook", "pc"],
    "phone": ["smartphone", "mobile", "iphone", "android"],
    "headphones": ["earbuds", "audio", "headset", "earphones"],
    "watch": ["smartwatch", "timepiece", "wearable"],
    "shoes": ["sneakers", "footwear", "running"],
    "shirt": ["t-shirt", "apparel", "top", "tee"],
    "camera": ["dslr", "mirrorless", "photography"],
}


def active_products_qs():
    return Product.objects.filter(
        status=Product.Status.ACTIVE, vendor__approval_status="APPROVED"
    ).select_related("category", "subcategory", "brand", "vendor", "inventory").prefetch_related(
        "images", "variants"
    )


def get_personalized_recommendations(user=None, limit=8):
    """Score products by user's category/brand affinity from views, wishlist, and purchases."""
    qs = active_products_qs()
    if not user or not user.is_authenticated:
        return list(qs.order_by("-is_featured", "-sold_count", "-rating_avg")[:limit])

    viewed_ids = list(
        ProductView.objects.filter(user=user).values_list("product_id", flat=True)[:30]
    )
    wishlist_ids = list(
        WishlistItem.objects.filter(wishlist__user=user).values_list("product_id", flat=True)
    )
    purchased_ids = list(
        OrderItem.objects.filter(order__customer=user).values_list("product_id", flat=True)
    )

    seed_ids = set(viewed_ids + wishlist_ids + purchased_ids)
    if not seed_ids:
        return list(qs.order_by("-is_trending", "-rating_avg", "-sold_count")[:limit])

    seeds = Product.objects.filter(id__in=seed_ids).values("category_id", "brand_id")
    cat_weights = Counter(s["category_id"] for s in seeds if s["category_id"])
    brand_weights = Counter(s["brand_id"] for s in seeds if s["brand_id"])

    candidates = qs.exclude(id__in=purchased_ids)[:80]
    scored = []
    for p in candidates:
        score = (
            cat_weights.get(p.category_id, 0) * 3.0
            + brand_weights.get(p.brand_id, 0) * 2.0
            + float(p.rating_avg) * 0.6
            + min(p.sold_count, 50) * 0.05
        )
        scored.append((score, p))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [p for _, p in scored[:limit]]


def get_similar_products(product, limit=6):
    """Find similar products using category, brand, and price-band proximity."""
    qs = active_products_qs().exclude(pk=product.pk)
    candidates = list(
        qs.filter(Q(category_id=product.category_id) | Q(brand_id=product.brand_id))[:40]
    )
    if not candidates:
        candidates = list(qs.order_by("-rating_avg")[:limit])

    target_price = float(product.effective_price or 1)
    scored = []
    for c in candidates:
        score = 0.0
        if c.category_id == product.category_id:
            score += 4.0
        if c.subcategory_id and c.subcategory_id == product.subcategory_id:
            score += 2.0
        if c.brand_id and c.brand_id == product.brand_id:
            score += 2.5
        price_diff_ratio = abs(float(c.effective_price) - target_price) / max(target_price, 1.0)
        score += max(0.0, 2.0 - price_diff_ratio * 2.0)
        score += float(c.rating_avg) * 0.3
        scored.append((score, c))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [c for _, c in scored[:limit]]


def get_frequently_bought_together(product, limit=4):
    """Co-occurrence mining from OrderItem across orders with complementary fallback."""
    order_ids = OrderItem.objects.filter(product=product).values_list(
        "order_id", flat=True
    )[:100]
    co_counts = (
        OrderItem.objects.filter(order_id__in=order_ids)
        .exclude(product=product)
        .values("product_id")
        .annotate(freq=Count("id"))
        .order_by("-freq")[:limit]
    )
    co_ids = [r["product_id"] for r in co_counts]
    if co_ids:
        return list(active_products_qs().filter(id__in=co_ids)[:limit])
    return list(
        active_products_qs()
        .filter(category_id=product.category_id)
        .exclude(pk=product.pk)
        .order_by("-sold_count")[:limit]
    )


def smart_search_products(query: str, limit=20):
    """Tokenized multi-field search with synonym expansion and relevance scoring."""
    raw = (query or "").strip().lower()
    if not raw:
        return list(active_products_qs().order_by("-is_trending", "-sold_count")[:limit])

    tokens = [t for t in re.split(r"\s+", raw) if len(t) >= 2]
    expanded = set(tokens)
    for t in tokens:
        expanded.update(SYNONYM_MAP.get(t, []))

    q_filter = Q()
    for term in expanded:
        q_filter |= (
            Q(name__icontains=term)
            | Q(short_description__icontains=term)
            | Q(description__icontains=term)
            | Q(category__name__icontains=term)
            | Q(brand__name__icontains=term)
        )

    candidates = list(active_products_qs().filter(q_filter).distinct()[:60])
    scored = []
    for p in candidates:
        score = 0.0
        name_l = p.name.lower()
        if raw in name_l:
            score += 10.0
        for t in tokens:
            if t in name_l:
                score += 4.0
            if p.brand and t in p.brand.name.lower():
                score += 2.5
            if t in p.category.name.lower():
                score += 2.0
            if t in (p.short_description or "").lower():
                score += 1.5
        score += float(p.rating_avg) * 0.4 + min(p.sold_count, 40) * 0.05
        scored.append((score, p))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [p for _, p in scored[:limit]]


def shopping_assistant_reply(message: str, user=None):
    """Progressive AI shopping assistant: local budget/intent matching + optional LLM."""
    text = (message or "").strip()
    lower = text.lower()

    # Extract optional budget ceiling e.g. "under 5000", "below $200"
    budget_match = re.search(r"(?:under|below|less than|max|budget)\s*[$₹]?\s*(\d+(?:\.\d+)?)", lower)
    max_budget = Decimal(budget_match.group(1)) if budget_match else None

    qs = active_products_qs()
    if max_budget:
        qs = qs.filter(price__lte=max_budget) | qs.filter(discount_price__lte=max_budget)

    # Search relevant products using smart tokens (excluding stopwords)
    stopwords = {"i", "want", "need", "looking", "for", "a", "an", "the", "best", "good", "cheap", "under", "below", "with", "me", "find", "show", "recommend", "please"}
    keywords = [w for w in re.findall(r"[a-z0-9]+", lower) if w not in stopwords and not w.isdigit()]

    if keywords:
        q_filter = Q()
        for kw in keywords:
            q_filter |= Q(name__icontains=kw) | Q(category__name__icontains=kw) | Q(brand__name__icontains=kw) | Q(short_description__icontains=kw)
        matched = list(qs.filter(q_filter).distinct().order_by("-rating_avg", "-sold_count")[:5])
    else:
        matched = list(qs.order_by("-is_featured", "-rating_avg")[:5])

    if not matched:
        matched = list(active_products_qs().order_by("-rating_avg", "-sold_count")[:4])
        reply_text = (
            "I couldn't find an exact match for those criteria, so here are our top-rated marketplace picks instead."
        )
    else:
        budget_note = f" within your budget of {max_budget}" if max_budget else ""
        reply_text = (
            f"Based on your request{budget_note}, I curated {len(matched)} top-rated option(s) from verified NEXTRADE sellers."
        )

    # Optional OpenAI enhancement if configured
    if settings.OPENAI_API_KEY:
        try:
            import requests

            product_context = ", ".join(
                f"{p.name} (Price: {p.effective_price}, Rating: {p.rating_avg})"
                for p in matched
            )
            resp = requests.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                json={
                    "model": settings.LLM_MODEL,
                    "messages": [
                        {
                            "role": "system",
                            "content": "You are NEXTRADE Shopping Assistant. Be concise and helpful using only the provided catalog matches.",
                        },
                        {
                            "role": "user",
                            "content": f"User query: {text}\nCatalog matches: {product_context}",
                        },
                    ],
                    "max_tokens": 180,
                },
                timeout=8,
            )
            if resp.ok:
                reply_text = resp.json()["choices"][0]["message"]["content"]
        except Exception:
            pass

    return reply_text, matched


def generate_product_description(name: str, category: str = "", brand: str = "", key_features=None):
    """Generate polished enterprise product copy locally (with optional OpenAI upgrade)."""
    features = key_features or []
    if isinstance(features, str):
        features = [f.strip() for f in features.split(",") if f.strip()]

    brand_prefix = f"{brand} " if brand else ""
    cat_label = category or "essential gear"
    bullet_lines = "\n".join(f"• {f}" for f in features) if features else "• Precision-crafted for everyday reliability\n• Backed by verified seller fulfillment"

    local_short = (
        f"Discover the {brand_prefix}{name} — engineered for performance, durability, and modern style in {cat_label}."
    )[:480]
    local_full = (
        f"Elevate your experience with the {brand_prefix}{name}. Designed for demanding shoppers in the {cat_label} category, "
        f"it combines dependable build quality with seamless usability.\n\n"
        f"Key Highlights:\n{bullet_lines}\n\n"
        f"Every order is fulfilled through NEXTRADE's verified multi-vendor quality assurance network."
    )

    if settings.OPENAI_API_KEY:
        try:
            import requests

            resp = requests.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                json={
                    "model": settings.LLM_MODEL,
                    "messages": [
                        {
                            "role": "system",
                            "content": "Write a concise, persuasive e-commerce product description (120 words max).",
                        },
                        {
                            "role": "user",
                            "content": f"Product: {brand_prefix}{name}\nCategory: {cat_label}\nHighlights: {', '.join(features)}",
                        },
                    ],
                    "max_tokens": 220,
                },
                timeout=8,
            )
            if resp.ok:
                local_full = resp.json()["choices"][0]["message"]["content"]
        except Exception:
            pass

    return {"short_description": local_short, "description": local_full}


def get_review_sentiment_summary(product):
    """Aggregate sentiment breakdown across approved reviews."""
    reviews = Review.objects.filter(product=product, is_approved=True)
    total = reviews.count()
    if total == 0:
        return {
            "total_reviews": 0,
            "average_rating": float(product.rating_avg),
            "positive": 0,
            "neutral": 0,
            "negative": 0,
            "positive_percentage": 0,
            "overall_sentiment": "NEUTRAL",
        }
    counts = dict(reviews.values("sentiment").annotate(c=Count("id")).values_list("sentiment", "c"))
    pos = counts.get("POSITIVE", 0)
    neu = counts.get("NEUTRAL", 0)
    neg = counts.get("NEGATIVE", 0)
    overall = "POSITIVE" if pos >= neg and pos >= neu else ("NEGATIVE" if neg > pos else "NEUTRAL")
    return {
        "total_reviews": total,
        "average_rating": float(product.rating_avg),
        "positive": pos,
        "neutral": neu,
        "negative": neg,
        "positive_percentage": round((pos / total) * 100, 1),
        "overall_sentiment": overall,
    }
