from django.db import transaction
from django.db.models import F, Q
from django.shortcuts import get_object_or_404
from rest_framework import filters, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from apps.accounts.permissions import IsAdminRole, IsApprovedVendor
from apps.analytics.utils import log_audit
from apps.catalog.filters import ProductFilter
from apps.catalog.models import Brand, Category, Product, ProductImage
from apps.catalog.serializers import (
    BrandSerializer,
    CategorySerializer,
    InventorySerializer,
    ProductDetailSerializer,
    ProductImageSerializer,
    ProductListSerializer,
    ProductWriteSerializer,
)
from apps.inventory.models import Inventory
from apps.recommendations.models import ProductView, SearchHistory


class CategoryViewSet(viewsets.ModelViewSet):
    """Public category tree and admin CRUD."""

    queryset = Category.objects.filter(is_active=True).prefetch_related("subcategories")
    serializer_class = CategorySerializer
    pagination_class = None

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [IsAdminRole()]

    def get_queryset(self):
        qs = Category.objects.prefetch_related("subcategories")
        if not (
            self.request.user.is_authenticated
            and (self.request.user.role == "ADMIN" or self.request.user.is_superuser)
        ):
            qs = qs.filter(is_active=True)
        if self.action == "list" and self.request.query_params.get("tree") == "true":
            qs = qs.filter(parent__isnull=True)
        return qs

    def get_object(self):
        lookup = self.kwargs.get("pk")
        qs = self.get_queryset()
        if str(lookup).isdigit():
            return get_object_or_404(qs, pk=int(lookup))
        return get_object_or_404(qs, slug=lookup)


class BrandViewSet(viewsets.ModelViewSet):
    """Public brand directory and admin CRUD."""

    queryset = Brand.objects.filter(is_active=True)
    serializer_class = BrandSerializer
    pagination_class = None

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [IsAdminRole()]

    def get_object(self):
        lookup = self.kwargs.get("pk")
        if str(lookup).isdigit():
            return get_object_or_404(Brand, pk=int(lookup))
        return get_object_or_404(Brand, slug=lookup)


class ProductViewSet(viewsets.ModelViewSet):
    """Marketplace product catalog with filtering, sorting, comparison, and vendor isolation."""

    filterset_class = ProductFilter
    search_fields = ["name", "sku", "short_description", "description", "brand__name", "category__name"]
    ordering_fields = ["price", "discount_price", "created_at", "rating_avg", "sold_count", "view_count"]
    ordering = ["-created_at"]

    def get_permissions(self):
        if self.action in ("list", "retrieve", "autocomplete", "compare"):
            return [permissions.AllowAny()]
        if self.action in ("my_products", "create", "update", "partial_update", "destroy", "upload_image", "inventory"):
            return [permissions.IsAuthenticated()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        qs = Product.objects.select_related(
            "vendor", "category", "subcategory", "brand", "inventory"
        ).prefetch_related("images", "variants")
        user = self.request.user
        if self.action == "my_products":
            if not hasattr(user, "vendor_profile"):
                return qs.none()
            return qs.filter(vendor=user.vendor_profile)
        if user.is_authenticated and (user.role == "ADMIN" or user.is_superuser):
            return qs
        if user.is_authenticated and user.role == "VENDOR" and self.action in ("retrieve", "update", "partial_update", "destroy", "upload_image", "inventory"):
            return qs.filter(
                Q(status=Product.Status.ACTIVE, vendor__approval_status="APPROVED")
                | Q(vendor__user=user)
            )
        return qs.filter(status=Product.Status.ACTIVE, vendor__approval_status="APPROVED")

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return ProductWriteSerializer
        if self.action == "retrieve":
            return ProductDetailSerializer
        return ProductListSerializer

    def get_object(self):
        lookup = self.kwargs.get("pk")
        qs = self.get_queryset()
        if str(lookup).isdigit():
            return get_object_or_404(qs, pk=int(lookup))
        return get_object_or_404(qs, slug=lookup)

    def list(self, request, *args, **kwargs):
        search_q = request.query_params.get("search", "").strip()
        response = super().list(request, *args, **kwargs)
        if search_q:
            count = response.data.get("count", 0) if isinstance(response.data, dict) else len(response.data)
            SearchHistory.objects.create(
                user=request.user if request.user.is_authenticated else None,
                session_key=request.META.get("HTTP_X_SESSION_ID", "")[:64],
                query=search_q[:255],
                results_count=count,
            )
        return response

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        Product.objects.filter(pk=instance.pk).update(view_count=F("view_count") + 1)
        ProductView.objects.create(
            user=request.user if request.user.is_authenticated else None,
            session_key=request.META.get("HTTP_X_SESSION_ID", "")[:64],
            product=instance,
        )
        serializer = self.get_serializer(instance)
        return Response(serializer.data)

    def perform_create(self, serializer):
        user = self.request.user
        if user.role == "ADMIN" or user.is_superuser:
            vendor_id = self.request.data.get("vendor")
            if vendor_id:
                from apps.vendors.models import VendorProfile
                vendor = get_object_or_404(VendorProfile, pk=vendor_id)
            elif hasattr(user, "vendor_profile"):
                vendor = user.vendor_profile
            else:
                raise PermissionDenied("Admin must specify a vendor id when creating a product.")
        else:
            if not IsApprovedVendor().has_permission(self.request, self):
                raise PermissionDenied("Only approved vendors can publish products.")
            vendor = user.vendor_profile
        product = serializer.save(vendor=vendor)
        log_audit(self.request, user, "PRODUCT_CREATED", "Product", product.id, {"sku": product.sku})

    def perform_update(self, serializer):
        product = self.get_object()
        user = self.request.user
        if not (user.role == "ADMIN" or user.is_superuser):
            if not hasattr(user, "vendor_profile") or product.vendor_id != user.vendor_profile.id:
                raise PermissionDenied("You can only modify your own products.")
        updated = serializer.save()
        log_audit(self.request, user, "PRODUCT_UPDATED", "Product", updated.id)

    def perform_destroy(self, instance):
        user = self.request.user
        if not (user.role == "ADMIN" or user.is_superuser):
            if not hasattr(user, "vendor_profile") or instance.vendor_id != user.vendor_profile.id:
                raise PermissionDenied("You can only delete your own products.")
        log_audit(self.request, user, "PRODUCT_DELETED", "Product", instance.id, {"sku": instance.sku})
        instance.delete()

    @action(detail=False, methods=["get"], url_path="my-products")
    def my_products(self, request):
        if request.user.role != "VENDOR" or not hasattr(request.user, "vendor_profile"):
            raise PermissionDenied("Vendor account required.")
        qs = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = ProductListSerializer(page, many=True, context={"request": request})
            return self.get_paginated_response(serializer.data)
        serializer = ProductListSerializer(qs, many=True, context={"request": request})
        return Response(serializer.data)

    @action(detail=False, methods=["get"], url_path="autocomplete")
    def autocomplete(self, request):
        q = request.query_params.get("q", "").strip()
        if not q:
            return Response([])
        products = (
            self.get_queryset()
            .filter(Q(name__icontains=q) | Q(brand__name__icontains=q) | Q(category__name__icontains=q))
            .order_by("-sold_count", "-rating_avg")[:8]
        )
        data = ProductListSerializer(products, many=True, context={"request": request}).data
        return Response(data)

    @action(detail=False, methods=["get"], url_path="compare")
    def compare(self, request):
        ids_param = request.query_params.get("ids", "")
        id_list = [int(i) for i in ids_param.split(",") if i.strip().isdigit()][:4]
        products = self.get_queryset().filter(id__in=id_list)
        return Response(
            ProductDetailSerializer(products, many=True, context={"request": request}).data
        )

    @action(
        detail=True,
        methods=["post"],
        url_path="upload-image",
        parser_classes=[MultiPartParser, FormParser],
    )
    def upload_image(self, request, pk=None):
        product = self.get_object()
        user = request.user
        if not (user.role == "ADMIN" or user.is_superuser):
            if not hasattr(user, "vendor_profile") or product.vendor_id != user.vendor_profile.id:
                raise PermissionDenied("You can only upload images to your own products.")
        serializer = ProductImageSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        is_primary = str(request.data.get("is_primary", "false")).lower() == "true"
        if is_primary:
            product.images.update(is_primary=False)
        img = serializer.save(product=product, is_primary=is_primary)
        return Response(
            ProductImageSerializer(img, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["get", "patch"], url_path="inventory")
    @transaction.atomic
    def inventory(self, request, pk=None):
        product = self.get_object()
        inv, _ = Inventory.objects.get_or_create(product=product)
        if request.method == "GET":
            return Response(InventorySerializer(inv).data)
        user = request.user
        if not (user.role == "ADMIN" or user.is_superuser):
            if not hasattr(user, "vendor_profile") or product.vendor_id != user.vendor_profile.id:
                raise PermissionDenied("You can only update your own inventory.")
        serializer = InventorySerializer(inv, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        if inv.available_quantity == 0 and product.status == Product.Status.ACTIVE:
            product.status = Product.Status.OUT_OF_STOCK
            product.save(update_fields=["status"])
        elif inv.available_quantity > 0 and product.status == Product.Status.OUT_OF_STOCK:
            product.status = Product.Status.ACTIVE
            product.save(update_fields=["status"])
        return Response(serializer.data)
