from django.db.models import F
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from apps.catalog.serializers import InventorySerializer
from apps.inventory.models import Inventory


class InventoryListSerializer(InventorySerializer):
    product_id = InventorySerializer
    sku = None

    class Meta(InventorySerializer.Meta):
        fields = ["id", "product", *InventorySerializer.Meta.fields]


class InventoryViewSet(viewsets.ModelViewSet):
    """Vendor and Admin inventory management endpoints."""

    serializer_class = InventoryListSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = Inventory.objects.select_related("product", "product__vendor")
        if user.role == "ADMIN" or user.is_superuser:
            return qs
        if user.role == "VENDOR" and hasattr(user, "vendor_profile"):
            return qs.filter(product__vendor=user.vendor_profile)
        return qs.none()

    def perform_update(self, serializer):
        inv = self.get_object()
        user = self.request.user
        if not (user.role == "ADMIN" or user.is_superuser):
            if not hasattr(user, "vendor_profile") or inv.product.vendor_id != user.vendor_profile.id:
                raise PermissionDenied("Not authorized for this product inventory.")
        serializer.save()

    @action(detail=False, methods=["get"], url_path="low-stock")
    def low_stock(self, request):
        qs = self.get_queryset().filter(
            quantity__lte=F("low_stock_threshold") + F("reserved_quantity")
        )
        data = [
            {
                "product_id": i.product_id,
                "product_name": i.product.name,
                "sku": i.product.sku,
                "quantity": i.quantity,
                "reserved_quantity": i.reserved_quantity,
                "available_quantity": i.available_quantity,
                "low_stock_threshold": i.low_stock_threshold,
            }
            for i in qs
        ]
        return Response(data)
