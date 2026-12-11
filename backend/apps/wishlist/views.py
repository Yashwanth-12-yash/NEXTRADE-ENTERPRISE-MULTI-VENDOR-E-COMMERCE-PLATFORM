from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.viewsets import ViewSet

from apps.cart.models import Cart, CartItem
from apps.cart.services import get_available_stock
from apps.catalog.models import Product, ProductVariant
from apps.wishlist.models import Wishlist, WishlistItem
from apps.wishlist.serializers import WishlistItemSerializer


class WishlistViewSet(ViewSet):
    """Persistent customer wishlist with one-click move-to-cart."""

    permission_classes = [permissions.IsAuthenticated]

    def _get_wishlist(self, user):
        wishlist, _ = Wishlist.objects.get_or_create(user=user)
        return wishlist

    def _serialize(self, wishlist, request):
        items = wishlist.items.select_related(
            "product", "product__vendor", "product__category", "product__brand", "product__inventory", "variant"
        ).prefetch_related("product__images")
        return {
            "id": wishlist.id,
            "count": items.count(),
            "items": WishlistItemSerializer(
                items, many=True, context={"request": request}
            ).data,
        }

    def list(self, request):
        wishlist = self._get_wishlist(request.user)
        return Response(self._serialize(wishlist, request))

    @action(detail=False, methods=["post"], url_path="items")
    def add_item(self, request):
        product_id = request.data.get("product_id")
        variant_id = request.data.get("variant_id")
        product = get_object_or_404(Product, pk=product_id)
        variant = None
        if variant_id:
            variant = get_object_or_404(ProductVariant, pk=variant_id, product=product)

        wishlist = self._get_wishlist(request.user)
        WishlistItem.objects.get_or_create(
            wishlist=wishlist, product=product, defaults={"variant": variant}
        )
        return Response(self._serialize(wishlist, request), status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["delete"], url_path="items/(?P<item_id>[^/.]+)")
    def remove_item(self, request, item_id=None):
        wishlist = self._get_wishlist(request.user)
        item = get_object_or_404(WishlistItem, pk=item_id, wishlist=wishlist)
        item.delete()
        return Response(self._serialize(wishlist, request))

    @action(detail=False, methods=["delete"], url_path="product/(?P<product_id>[^/.]+)")
    def remove_by_product(self, request, product_id=None):
        wishlist = self._get_wishlist(request.user)
        WishlistItem.objects.filter(wishlist=wishlist, product_id=product_id).delete()
        return Response(self._serialize(wishlist, request))

    @action(detail=False, methods=["post"], url_path="items/(?P<item_id>[^/.]+)/move-to-cart")
    @transaction.atomic
    def move_to_cart(self, request, item_id=None):
        wishlist = self._get_wishlist(request.user)
        item = get_object_or_404(WishlistItem, pk=item_id, wishlist=wishlist)
        available = get_available_stock(item.product, item.variant)
        if available < 1:
            return Response(
                {"detail": f"{item.product.name} is currently out of stock."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        cart, _ = Cart.objects.get_or_create(user=request.user)
        cart_item, created = CartItem.objects.get_or_create(
            cart=cart,
            product=item.product,
            variant=item.variant,
            defaults={"quantity": 1},
        )
        if not created:
            if available < cart_item.quantity + 1:
                return Response(
                    {"detail": f"Maximum available stock ({available}) already in cart."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            cart_item.quantity += 1
            cart_item.save(update_fields=["quantity"])
        item.delete()
        return Response(self._serialize(wishlist, request))
