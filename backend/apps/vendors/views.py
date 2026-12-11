from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Count, F, Sum
from django.db.models.functions import TruncMonth
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from apps.accounts.permissions import IsAdminRole, IsVendor
from apps.analytics.utils import log_audit
from apps.catalog.models import Product
from apps.notifications.models import Notification
from apps.orders.models import OrderItem, VendorOrder
from apps.reviews.models import Review
from apps.vendors.models import VendorCommission, VendorProfile
from apps.vendors.serializers import (
    VendorApprovalSerializer,
    VendorCommissionSerializer,
    VendorProfileSerializer,
    VendorPublicSerializer,
    VendorRegistrationSerializer,
)


class VendorViewSet(viewsets.ModelViewSet):
    """Multi-vendor registration, storefront listing, dashboard analytics, and admin approvals."""

    queryset = VendorProfile.objects.select_related("user").all()
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    lookup_field = "pk"

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        if self.action in ("approve", "pending"):
            return [IsAdminRole()]
        if self.action in ("me", "dashboard", "commissions"):
            return [IsVendor()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        qs = super().get_queryset()
        if user.is_authenticated and (user.role == "ADMIN" or user.is_superuser):
            status_param = self.request.query_params.get("status")
            if status_param:
                qs = qs.filter(approval_status=status_param)
            return qs
        return qs.filter(approval_status=VendorProfile.ApprovalStatus.APPROVED)

    def get_serializer_class(self):
        if self.action in ("list", "retrieve") and not (
            self.request.user.is_authenticated
            and (self.request.user.role == "ADMIN" or self.request.user.is_superuser)
        ):
            return VendorPublicSerializer
        return VendorProfileSerializer

    @action(detail=False, methods=["post"], url_path="register")
    @transaction.atomic
    def register(self, request):
        if hasattr(request.user, "vendor_profile"):
            return Response(
                {"detail": "Vendor profile already exists for this user."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = VendorRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vendor = serializer.save(
            user=request.user,
            approval_status=VendorProfile.ApprovalStatus.PENDING,
        )
        if request.user.role == "CUSTOMER":
            request.user.role = "VENDOR"
            request.user.save(update_fields=["role"])
        log_audit(
            request,
            request.user,
            "VENDOR_REGISTERED",
            "VendorProfile",
            vendor.id,
            {"business_name": vendor.business_name},
        )
        return Response(
            VendorProfileSerializer(vendor, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=False, methods=["get", "patch"], url_path="me")
    def me(self, request):
        vendor = get_object_or_404(VendorProfile, user=request.user)
        if request.method == "GET":
            return Response(
                VendorProfileSerializer(vendor, context={"request": request}).data
            )
        serializer = VendorProfileSerializer(
            vendor, data=request.data, partial=True
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            VendorProfileSerializer(vendor, context={"request": request}).data
        )

    @action(detail=False, methods=["get"], url_path="dashboard")
    def dashboard(self, request):
        vendor = get_object_or_404(VendorProfile, user=request.user)
        vendor_orders = VendorOrder.objects.filter(vendor=vendor)
        valid_orders = vendor_orders.exclude(status="CANCELLED")
        revenue = valid_orders.aggregate(total=Sum("total_amount"))[
            "total"
        ] or Decimal("0.00")
        total_orders = vendor_orders.count()
        pending_orders = vendor_orders.filter(
            status__in=["PENDING", "CONFIRMED", "PROCESSING", "PACKED"]
        ).count()
        products_qs = Product.objects.filter(vendor=vendor)
        total_products = products_qs.count()
        low_stock_products = products_qs.filter(
            inventory__quantity__lte=F("inventory__low_stock_threshold")
        ).count()

        six_months_ago = timezone.now() - timedelta(days=180)
        monthly_sales = (
            valid_orders.filter(created_at__gte=six_months_ago)
            .annotate(month=TruncMonth("created_at"))
            .values("month")
            .annotate(revenue=Sum("total_amount"), orders=Count("id"))
            .order_by("month")
        )
        sales_chart = [
            {
                "month": row["month"].strftime("%b %Y") if row["month"] else "",
                "revenue": float(row["revenue"] or 0),
                "orders": row["orders"],
            }
            for row in monthly_sales
        ]

        top_products = list(
            OrderItem.objects.filter(vendor=vendor)
            .values("product_id", "product_name", "sku")
            .annotate(units=Sum("quantity"), sales=Sum("line_total"))
            .order_by("-sales")[:5]
        )

        recent_reviews = list(
            Review.objects.filter(product__vendor=vendor)
            .select_related("user", "product")
            .values(
                "id",
                "rating",
                "title",
                "comment",
                "sentiment",
                "created_at",
                "product__name",
                "user__username",
            )[:5]
        )

        commission_totals = VendorCommission.objects.filter(vendor=vendor).aggregate(
            total_commission=Sum("commission_amount"),
            total_net=Sum("net_payout"),
        )

        return Response(
            {
                "vendor": VendorProfileSerializer(
                    vendor, context={"request": request}
                ).data,
                "kpis": {
                    "total_revenue": float(revenue),
                    "net_payout": float(commission_totals["total_net"] or 0),
                    "total_commission": float(
                        commission_totals["total_commission"] or 0
                    ),
                    "total_orders": total_orders,
                    "pending_orders": pending_orders,
                    "total_products": total_products,
                    "low_stock_products": low_stock_products,
                },
                "sales_chart": sales_chart,
                "top_products": top_products,
                "recent_reviews": recent_reviews,
            }
        )

    @action(detail=False, methods=["get"], url_path="commissions")
    def commissions(self, request):
        vendor = get_object_or_404(VendorProfile, user=request.user)
        qs = VendorCommission.objects.filter(vendor=vendor).select_related(
            "vendor_order", "vendor_order__order"
        )
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = VendorCommissionSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        return Response(VendorCommissionSerializer(qs, many=True).data)

    @action(detail=False, methods=["get"], url_path="pending")
    def pending(self, request):
        qs = VendorProfile.objects.filter(
            approval_status=VendorProfile.ApprovalStatus.PENDING
        )
        return Response(
            VendorProfileSerializer(
                qs, many=True, context={"request": request}
            ).data
        )

    @action(detail=True, methods=["post"], url_path="approve")
    @transaction.atomic
    def approve(self, request, pk=None):
        vendor = get_object_or_404(VendorProfile, pk=pk)
        serializer = VendorApprovalSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        act = serializer.validated_data["action"]
        reason = serializer.validated_data.get("reason", "")
        commission_rate = serializer.validated_data.get("commission_rate")

        if act == "APPROVE":
            vendor.approval_status = VendorProfile.ApprovalStatus.APPROVED
            vendor.approved_at = timezone.now()
            vendor.rejection_reason = ""
            if commission_rate is not None:
                vendor.commission_rate = commission_rate
            msg = f"Congratulations! Your vendor store '{vendor.business_name}' has been approved."
        elif act == "REJECT":
            vendor.approval_status = VendorProfile.ApprovalStatus.REJECTED
            vendor.rejection_reason = reason
            msg = f"Your vendor application '{vendor.business_name}' was rejected. Reason: {reason}"
        else:
            vendor.approval_status = VendorProfile.ApprovalStatus.SUSPENDED
            vendor.rejection_reason = reason
            msg = f"Your vendor store '{vendor.business_name}' has been suspended. Reason: {reason}"

        vendor.save()
        Notification.objects.create(
            user=vendor.user,
            title=f"Vendor Status Updated: {vendor.approval_status}",
            message=msg,
            category="VENDOR",
            link="/vendor/dashboard",
        )
        log_audit(
            request,
            request.user,
            f"VENDOR_{act}",
            "VendorProfile",
            vendor.id,
            {"reason": reason},
        )
        return Response(
            VendorProfileSerializer(vendor, context={"request": request}).data
        )
