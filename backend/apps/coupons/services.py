from decimal import Decimal, ROUND_HALF_UP
from django.utils import timezone

from apps.coupons.models import Coupon, CouponUsage


def validate_and_calculate_coupon(code, subtotal, user=None):
    """Validate coupon code and compute discount amount on the backend."""
    if not code:
        return None, Decimal("0.00"), None

    normalized = code.strip().upper()
    now = timezone.now()
    coupon = Coupon.objects.filter(code=normalized, is_active=True).first()
    if not coupon:
        return None, Decimal("0.00"), "Invalid or inactive coupon code."

    if coupon.valid_from > now or coupon.valid_until < now:
        return None, Decimal("0.00"), "This coupon has expired or is not yet active."

    if coupon.used_count >= coupon.usage_limit:
        return None, Decimal("0.00"), "Coupon usage limit has been reached."

    if user and user.is_authenticated:
        user_uses = CouponUsage.objects.filter(coupon=coupon, user=user).count()
        if user_uses >= coupon.per_user_limit:
            return None, Decimal("0.00"), "You have already used this coupon."

    if subtotal < coupon.min_order_amount:
        return (
            None,
            Decimal("0.00"),
            f"Minimum order amount of {coupon.min_order_amount} required for this coupon.",
        )

    if coupon.discount_type == Coupon.DiscountType.PERCENTAGE:
        discount = (subtotal * coupon.discount_value / Decimal("100")).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        if coupon.max_discount_amount is not None:
            discount = min(discount, coupon.max_discount_amount)
    else:
        discount = min(coupon.discount_value, subtotal)

    return coupon, discount, None
