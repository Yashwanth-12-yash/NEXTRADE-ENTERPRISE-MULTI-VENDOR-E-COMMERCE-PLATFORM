import json

from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminRole
from apps.analytics.utils import log_audit
from apps.orders.models import Order, OrderStatus
from apps.payments.models import Payment, Refund
from apps.payments.serializers import (
    PaymentSerializer,
    PaymentVerifySerializer,
    RefundSerializer,
)
from apps.payments.services import (
    PaymentGatewayError,
    PaymentService,
    RazorpayPaymentGateway,
)


class PaymentViewSet(viewsets.ReadOnlyModelViewSet):
    """Payment methods, verification, failure handling, and refund management."""

    serializer_class = PaymentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = Payment.objects.select_related("order", "user")
        if user.role == "ADMIN" or user.is_superuser:
            return qs
        return qs.filter(user=user)

    @action(detail=False, methods=["get"], url_path="methods", permission_classes=[permissions.AllowAny])
    def methods(self, request):
        return Response(PaymentService.available_methods())

    @action(detail=False, methods=["post"], url_path="verify")
    def verify(self, request):
        serializer = PaymentVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        order = get_object_or_404(
            Order, order_number=d["order_number"], customer=request.user
        )
        try:
            payment = PaymentService.verify_razorpay_payment(
                order=order,
                razorpay_order_id=d["razorpay_order_id"],
                razorpay_payment_id=d["razorpay_payment_id"],
                razorpay_signature=d["razorpay_signature"],
            )
        except PaymentGatewayError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        log_audit(request, request.user, "PAYMENT_VERIFIED", "Payment", payment.id)
        return Response(PaymentSerializer(payment).data)

    @action(detail=False, methods=["post"], url_path="mark-failed")
    @transaction.atomic
    def mark_failed(self, request):
        order_number = request.data.get("order_number")
        reason = request.data.get("reason", "Payment cancelled or failed at gateway.")
        order = get_object_or_404(Order, order_number=order_number, customer=request.user)
        payment = order.payments.order_by("-created_at").first()
        if payment and payment.status == Payment.Status.PENDING:
            payment.status = Payment.Status.FAILED
            payment.failure_reason = reason
            payment.save(update_fields=["status", "failure_reason", "updated_at"])
        order.payment_status = Order.PaymentStatus.FAILED
        order.save(update_fields=["payment_status", "updated_at"])
        return Response({"detail": "Payment failure recorded."})

    @action(detail=False, methods=["get"], url_path="refunds")
    def refunds(self, request):
        user = request.user
        qs = Refund.objects.select_related("order", "payment")
        if not (user.role == "ADMIN" or user.is_superuser):
            qs = qs.filter(order__customer=user)
        return Response(RefundSerializer(qs, many=True).data)

    @action(
        detail=False,
        methods=["post"],
        url_path="refunds/(?P<refund_id>[^/.]+)/process",
        permission_classes=[IsAdminRole],
    )
    @transaction.atomic
    def process_refund(self, request, refund_id=None):
        refund = get_object_or_404(Refund, pk=refund_id)
        refund.status = Refund.Status.PROCESSED
        refund.processed_by = request.user
        refund.save(update_fields=["status", "processed_by", "updated_at"])
        refund.payment.status = Payment.Status.REFUNDED
        refund.payment.save(update_fields=["status", "updated_at"])
        refund.order.payment_status = Order.PaymentStatus.REFUNDED
        refund.order.status = OrderStatus.REFUNDED
        refund.order.save(update_fields=["payment_status", "status", "updated_at"])
        log_audit(request, request.user, "REFUND_PROCESSED", "Refund", refund.id)
        return Response(RefundSerializer(refund).data)


class RazorpayWebhookView(APIView):
    """Webhook endpoint with HMAC-SHA256 signature verification."""

    permission_classes = [permissions.AllowAny]

    @transaction.atomic
    def post(self, request):
        signature = request.META.get("HTTP_X_RAZORPAY_SIGNATURE", "")
        raw_body = request.body
        try:
            valid = RazorpayPaymentGateway.verify_webhook_signature(raw_body, signature)
        except PaymentGatewayError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        if not valid:
            return Response(
                {"detail": "Invalid webhook signature."},
                status=status.HTTP_403_FORBIDDEN,
            )

        payload = json.loads(raw_body.decode("utf-8"))
        event = payload.get("event", "")
        entity = payload.get("payload", {}).get("payment", {}).get("entity", {})
        rp_order_id = entity.get("order_id")
        rp_payment_id = entity.get("id")

        if rp_order_id:
            payment = Payment.objects.select_for_update().filter(
                gateway_order_id=rp_order_id
            ).first()
            if payment:
                if event == "payment.captured":
                    payment.status = Payment.Status.CAPTURED
                    payment.gateway_payment_id = rp_payment_id or payment.gateway_payment_id
                    payment.save(update_fields=["status", "gateway_payment_id", "updated_at"])
                    payment.order.payment_status = Order.PaymentStatus.PAID
                    payment.order.status = OrderStatus.CONFIRMED
                    payment.order.save(update_fields=["payment_status", "status", "updated_at"])
                elif event == "payment.failed":
                    payment.status = Payment.Status.FAILED
                    payment.failure_reason = entity.get("error_description", "Gateway payment failed")
                    payment.save(update_fields=["status", "failure_reason", "updated_at"])
                    payment.order.payment_status = Order.PaymentStatus.FAILED
                    payment.order.save(update_fields=["payment_status", "updated_at"])

        return Response({"status": "ok"})
