import hashlib
import hmac
from decimal import Decimal

from django.conf import settings
from django.db import transaction

from apps.payments.models import Payment


class PaymentGatewayError(Exception):
    """Raised when payment gateway configuration or verification fails."""


class CODPaymentGateway:
    """Cash on Delivery payment workflow."""

    @staticmethod
    def initiate(order, user):
        payment = Payment.objects.create(
            order=order,
            user=user,
            method=Payment.Method.COD,
            status=Payment.Status.PENDING,
            amount=order.grand_total,
            currency="INR",
            raw_response={"mode": "cash_on_delivery"},
        )
        return payment, {"mode": "COD", "message": "Pay on delivery."}


class RazorpayPaymentGateway:
    """Razorpay test/live mode integration via official SDK and HMAC verification."""

    @staticmethod
    def _is_configured():
        return bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET)

    @classmethod
    def initiate(cls, order, user):
        if not cls._is_configured():
            raise PaymentGatewayError(
                "Razorpay credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured. "
                "Please select Cash on Delivery or configure Razorpay test credentials."
            )
        import razorpay

        client = razorpay.Client(
            auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)
        )
        amount_paise = int((order.grand_total * Decimal("100")).to_integral_value())
        rp_order = client.order.create(
            {
                "amount": amount_paise,
                "currency": "INR",
                "receipt": order.order_number,
                "payment_capture": 1,
            }
        )
        payment = Payment.objects.create(
            order=order,
            user=user,
            method=Payment.Method.RAZORPAY,
            status=Payment.Status.PENDING,
            amount=order.grand_total,
            currency="INR",
            gateway_order_id=rp_order["id"],
            raw_response=rp_order,
        )
        return payment, {
            "mode": "RAZORPAY",
            "key_id": settings.RAZORPAY_KEY_ID,
            "razorpay_order_id": rp_order["id"],
            "amount": amount_paise,
            "currency": "INR",
        }

    @staticmethod
    def verify_signature(razorpay_order_id, razorpay_payment_id, razorpay_signature):
        if not settings.RAZORPAY_KEY_SECRET:
            raise PaymentGatewayError("Razorpay secret is not configured.")
        payload = f"{razorpay_order_id}|{razorpay_payment_id}".encode("utf-8")
        expected = hmac.new(
            settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
            payload,
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(expected, razorpay_signature or "")

    @staticmethod
    def verify_webhook_signature(raw_body, signature):
        secret = settings.RAZORPAY_WEBHOOK_SECRET or settings.RAZORPAY_KEY_SECRET
        if not secret:
            raise PaymentGatewayError("Razorpay webhook secret is not configured.")
        expected = hmac.new(
            secret.encode("utf-8"), raw_body, hashlib.sha256
        ).hexdigest()
        return hmac.compare_digest(expected, signature or "")


class PaymentService:
    """Unified payment abstraction supporting COD and Razorpay."""

    @staticmethod
    def available_methods():
        return [
            {
                "code": "COD",
                "name": "Cash on Delivery",
                "enabled": True,
                "description": "Pay with cash or UPI at your doorstep.",
            },
            {
                "code": "RAZORPAY",
                "name": "Razorpay Online Payment",
                "enabled": RazorpayPaymentGateway._is_configured(),
                "description": (
                    "Cards, UPI & NetBanking (Test Mode Active)"
                    if RazorpayPaymentGateway._is_configured()
                    else "Requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server environment."
                ),
            },
        ]

    @staticmethod
    def initiate_payment(order, user, method):
        if method == Payment.Method.COD:
            return CODPaymentGateway.initiate(order, user)
        if method == Payment.Method.RAZORPAY:
            return RazorpayPaymentGateway.initiate(order, user)
        raise PaymentGatewayError(f"Unsupported payment method: {method}")

    @staticmethod
    @transaction.atomic
    def verify_razorpay_payment(order, razorpay_order_id, razorpay_payment_id, razorpay_signature):
        payment = Payment.objects.select_for_update().filter(
            order=order, gateway_order_id=razorpay_order_id
        ).first()
        if not payment:
            raise PaymentGatewayError("Matching payment record not found.")

        if not RazorpayPaymentGateway.verify_signature(
            razorpay_order_id, razorpay_payment_id, razorpay_signature
        ):
            payment.status = Payment.Status.FAILED
            payment.failure_reason = "Invalid Razorpay payment signature."
            payment.save(update_fields=["status", "failure_reason", "updated_at"])
            order.payment_status = order.PaymentStatus.FAILED
            order.save(update_fields=["payment_status", "updated_at"])
            raise PaymentGatewayError("Payment signature verification failed.")

        payment.gateway_payment_id = razorpay_payment_id
        payment.gateway_signature = razorpay_signature
        payment.status = Payment.Status.CAPTURED
        payment.save(
            update_fields=[
                "gateway_payment_id",
                "gateway_signature",
                "status",
                "updated_at",
            ]
        )
        order.payment_status = order.PaymentStatus.PAID
        order.status = "CONFIRMED"
        order.save(update_fields=["payment_status", "status", "updated_at"])
        return payment
