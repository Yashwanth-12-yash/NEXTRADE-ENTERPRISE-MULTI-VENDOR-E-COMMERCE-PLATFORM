from rest_framework import serializers
from apps.catalog.serializers import ProductListSerializer, ProductVariantSerializer
from apps.wishlist.models import WishlistItem


class WishlistItemSerializer(serializers.ModelSerializer):
    product = ProductListSerializer(read_only=True)
    variant = ProductVariantSerializer(read_only=True)

    class Meta:
        model = WishlistItem
        fields = ["id", "product", "variant", "added_at"]
