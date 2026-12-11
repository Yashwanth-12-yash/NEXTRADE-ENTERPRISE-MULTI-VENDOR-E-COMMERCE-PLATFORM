from decimal import Decimal, ROUND_HALF_UP
from django.conf import settings

from apps.coupons.services import validate_and_calculate_coupon


def get_available_stock(product, variant=None):
    if variant is not None:
        return variant.stock
    inv = getattr(product, "inventory", None)
    return inv.available_quantity if inv else 0


def calculate_cart_summary(cart, coupon_code=None):
    """Compute authoritative cart pricing breakdown on the backend."""
    items = list(
        cart.items.select_related(
            "product", "product__vendor", "product__inventory", "variant"
        ).prefetch_related("product__images")
    )
    subtotal = Decimal("0.00")
    product_savings = Decimal("0.00")
    item_count = 0

    for item in items:
        unit_price = item.unit_price
        regular_price = item.product.price
        subtotal += unit_price * item.quantity
        if regular_price > unit_price:
            product_savings += (regular_price - unit_price) * item.quantity
        item_count += item.quantity

    code_to_use = coupon_code if coupon_code is not None else cart.coupon_code
    coupon, coupon_discount, coupon_error = validate_and_calculate_coupon(
        code_to_use, subtotal, user=cart.user
    )
    if coupon_error:
        coupon_discount = Decimal("0.00")

    taxable_amount = max(Decimal("0.00"), subtotal - coupon_discount)
    free_threshold = Decimal(str(settings.FREE_SHIPPING_THRESHOLD))
    flat_shipping = Decimal(str(settings.FLAT_SHIPPING_FEE))
    if subtotal == 0 or taxable_amount >= free_threshold:
        shipping_fee = Decimal("0.00")
    else:
        shipping_fee = flat_shipping

    tax_rate = Decimal(str(settings.DEFAULT_TAX_RATE))
    tax_amount = (taxable_amount * tax_rate).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    grand_total = (taxable_amount + shipping_fee + tax_amount).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )

    return {
        "items": items,
        "item_count": item_count,
        "subtotal": subtotal.quantize(Decimal("0.01")),
        "product_savings": product_savings.quantize(Decimal("0.01")),
        "coupon_code": coupon.code if coupon else "",
        "coupon_discount": coupon_discount.quantize(Decimal("0.01")),
        "coupon_error": coupon_error if code_to_use else None,
        "shipping_fee": shipping_fee.quantize(Decimal("0.01")),
        "free_shipping_threshold": free_threshold.quantize(Decimal("0.01")),
        "tax_rate": float(tax_rate),
        "tax_amount": tax_amount,
        "grand_total": grand_total,
    }
