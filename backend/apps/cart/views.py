from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.viewsets import ViewSet

from apps.cart.models import Cart, CartItem
from apps.cart.serializers import (
    CartItemAddSerializer,
    CartItemSerializer,
    CartItemUpdateSerializer,
)
from apps.cart.services import calculate_cart_summary, get_available_stock
from apps.catalog.models import Product, ProductVariant
from apps.coupons.services import validate_and_calculate_coupon


class CartViewSet(ViewSet):
    """Persistent shopping cart with backend stock validation & pricing."""

    permission_classes = [permissions.IsAuthenticated]

    def _get_cart(self, user):
        cart, _ = Cart.objects.get_or_create(user=user)
        return cart

    def _serialize_cart(self, cart, request):
        summary = calculate_cart_summary(cart)
        return {
            "id": cart.id,
            "items": CartItemSerializer(
                summary["items"], many=True, context={"request": request}
            ).data,
            "item_count": summary["item_count"],
            "subtotal": str(summary["subtotal"]),
            "product_savings": str(summary["product_savings"]),
            "coupon_code": summary["coupon_code"],
            "coupon_discount": str(summary["coupon_discount"]),
            "coupon_error": summary["coupon_error"],
            "shipping_fee": str(summary["shipping_fee"]),
            "free_shipping_threshold": str(summary["free_shipping_threshold"]),
            "tax_rate": summary["tax_rate"],
            "tax_amount": str(summary["tax_amount"]),
            "grand_total": str(summary["grand_total"]),
        }

    def list(self, request):
        cart = self._get_cart(request.user)
        return Response(self._serialize_cart(cart, request))

    @action(detail=False, methods=["post"], url_path="items")
    def add_item(self, request):
        serializer = CartItemAddSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = get_object_or_404(
            Product.objects.select_related("inventory", "vendor"),
            pk=serializer.validated_data["product_id"],
            status=Product.Status.ACTIVE,
            vendor__approval_status="APPROVED",
        )
        variant_id = serializer.validated_data.get("variant_id")
        variant = None
        if variant_id:
            variant = get_object_or_404(
                ProductVariant, pk=variant_id, product=product, is_active=True
            )

        qty = serializer.validated_data["quantity"]
        cart = self._get_cart(request.user)
        existing = CartItem.objects.filter(
            cart=cart, product=product, variant=variant
        ).first()
        target_qty = (existing.quantity if existing else 0) + qty

        available = get_available_stock(product, variant)
        if available < target_qty:
            return Response(
                {
                    "detail": f"Only {available} unit(s) available in stock for {product.name}."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if existing:
            existing.quantity = target_qty
            existing.save(update_fields=["quantity"])
        else:
            CartItem.objects.create(
                cart=cart, product=product, variant=variant, quantity=qty
            )
        return Response(self._serialize_cart(cart, request), status=status.HTTP_200_OK)

    @action(detail=False, methods=["patch", "delete"], url_path="items/(?P<item_id>[^/.]+)")
    def item_detail(self, request, item_id=None):
        cart = self._get_cart(request.user)
        item = get_object_or_404(CartItem, pk=item_id, cart=cart)

        if request.method == "DELETE":
            item.delete()
            return Response(self._serialize_cart(cart, request))

        serializer = CartItemUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        qty = serializer.validated_data["quantity"]
        if qty <= 0:
            item.delete()
            return Response(self._serialize_cart(cart, request))

        available = get_available_stock(item.product, item.variant)
        if available < qty:
            return Response(
                {
                    "detail": f"Only {available} unit(s) available in stock for {item.product.name}."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        item.quantity = qty
        item.save(update_fields=["quantity"])
        return Response(self._serialize_cart(cart, request))

    @action(detail=False, methods=["post"], url_path="apply-coupon")
    def apply_coupon(self, request):
        cart = self._get_cart(request.user)
        code = request.data.get("code", "").strip()
        summary = calculate_cart_summary(cart, coupon_code="")
        coupon, discount, error = validate_and_calculate_coupon(
            code, summary["subtotal"], user=request.user
        )
        if error:
            return Response({"detail": error}, status=status.HTTP_400_BAD_REQUEST)
        cart.coupon_code = coupon.code
        cart.save(update_fields=["coupon_code"])
        return Response(self._serialize_cart(cart, request))

    @action(detail=False, methods=["post"], url_path="remove-coupon")
    def remove_coupon(self, request):
        cart = self._get_cart(request.user)
        cart.coupon_code = ""
        cart.save(update_fields=["coupon_code"])
        return Response(self._serialize_cart(cart, request))

    @action(detail=False, methods=["post"], url_path="clear")
    def clear(self, request):
        cart = self._get_cart(request.user)
        cart.items.all().delete()
        cart.coupon_code = ""
        cart.save(update_fields=["coupon_code"])
        return Response(self._serialize_cart(cart, request))
