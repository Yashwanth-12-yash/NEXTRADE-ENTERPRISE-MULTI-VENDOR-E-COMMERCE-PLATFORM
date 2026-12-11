from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Count, Sum
from django.db.models.functions import TruncMonth
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.permissions import IsAdminRole
from apps.accounts.serializers import UserSerializer
from apps.analytics.models import AuditLog
from apps.analytics.utils import log_audit
from apps.catalog.models import Product
from apps.orders.models import Order, OrderItem, OrderStatus
from apps.vendors.models import VendorCommission, VendorProfile
from apps.vendors.serializers import VendorCommissionSerializer

User = get_user_model()


class AuditLogSerializer(serializers.ModelSerializer):
    actor_email = serializers.EmailField(source="actor.email", read_only=True, default=None)

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "actor",
            "actor_email",
            "action",
            "resource_type",
            "resource_id",
            "details",
            "ip_address",
            "created_at",
        ]


class AdminAnalyticsViewSet(viewsets.ViewSet):
    """Enterprise Admin Dashboard analytics, user management, commissions, and audit logs."""

    permission_classes = [IsAdminRole]

    @action(detail=False, methods=["get"], url_path="overview")
    def overview(self, request):
        valid_orders = Order.objects.exclude(status=OrderStatus.CANCELLED)
        total_revenue = valid_orders.aggregate(total=Sum("grand_total"))[
            "total"
        ] or Decimal("0.00")
        total_orders = Order.objects.count()
        total_customers = User.objects.filter(role="CUSTOMER").count()
        total_vendors = VendorProfile.objects.count()
        pending_vendors = VendorProfile.objects.filter(
            approval_status=VendorProfile.ApprovalStatus.PENDING
        ).count()
        total_products = Product.objects.count()
        total_commissions = VendorCommission.objects.aggregate(
            total=Sum("commission_amount")
        )["total"] or Decimal("0.00")

        six_months_ago = timezone.now() - timedelta(days=180)
        monthly = (
            valid_orders.filter(created_at__gte=six_months_ago)
            .annotate(month=TruncMonth("created_at"))
            .values("month")
            .annotate(revenue=Sum("grand_total"), orders=Count("id"))
            .order_by("month")
        )
        revenue_trends = [
            {
                "month": row["month"].strftime("%b %Y") if row["month"] else "",
                "revenue": float(row["revenue"] or 0),
                "orders": row["orders"],
            }
            for row in monthly
        ]

        best_selling_products = list(
            OrderItem.objects.values("product_id", "product_name", "sku")
            .annotate(units=Sum("quantity"), revenue=Sum("line_total"))
            .order_by("-revenue")[:6]
        )

        top_vendors = list(
            VendorProfile.objects.filter(approval_status="APPROVED")
            .order_by("-total_sales")
            .values("id", "business_name", "total_sales", "rating", "commission_rate")[:6]
        )

        status_breakdown = list(
            Order.objects.values("status").annotate(count=Count("id")).order_by("-count")
        )

        return Response(
            {
                "kpis": {
                    "total_revenue": float(total_revenue),
                    "total_orders": total_orders,
                    "total_customers": total_customers,
                    "total_vendors": total_vendors,
                    "pending_vendors": pending_vendors,
                    "total_products": total_products,
                    "total_commissions": float(total_commissions),
                },
                "revenue_trends": revenue_trends,
                "best_selling_products": best_selling_products,
                "top_vendors": top_vendors,
                "status_breakdown": status_breakdown,
            }
        )

    @action(detail=False, methods=["get"], url_path="customers")
    def customers(self, request):
        users = User.objects.all().order_by("-created_at")
        role = request.query_params.get("role")
        if role:
            users = users.filter(role=role)
        return Response(UserSerializer(users[:100], many=True).data)

    @action(detail=False, methods=["post"], url_path="customers/(?P<user_id>[^/.]+)/toggle-active")
    def toggle_user_active(self, request, user_id=None):
        target = get_object_or_404(User, pk=user_id)
        if target == request.user:
            return Response(
                {"detail": "You cannot deactivate your own admin account."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        target.is_active = not target.is_active
        target.save(update_fields=["is_active"])
        log_audit(
            request,
            request.user,
            "USER_ACTIVE_TOGGLED",
            "User",
            target.id,
            {"is_active": target.is_active},
        )
        return Response(UserSerializer(target).data)

    @action(detail=False, methods=["get"], url_path="commissions")
    def commissions(self, request):
        qs = VendorCommission.objects.select_related("vendor", "vendor_order", "vendor_order__order")
        return Response(VendorCommissionSerializer(qs[:100], many=True).data)

    @action(detail=False, methods=["post"], url_path="commissions/(?P<commission_id>[^/.]+)/settle")
    def settle_commission(self, request, commission_id=None):
        comm = get_object_or_404(VendorCommission, pk=commission_id)
        comm.payout_status = VendorCommission.PayoutStatus.SETTLED
        comm.settled_at = timezone.now()
        comm.save(update_fields=["payout_status", "settled_at"])
        log_audit(request, request.user, "COMMISSION_SETTLED", "VendorCommission", comm.id)
        return Response(VendorCommissionSerializer(comm).data)

    @action(detail=False, methods=["get"], url_path="audit-logs")
    def audit_logs(self, request):
        logs = AuditLog.objects.select_related("actor")[:150]
        return Response(AuditLogSerializer(logs, many=True).data)
