from rest_framework import serializers
from apps.payments.models import Payment, Refund


class PaymentSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="order.order_number", read_only=True)
    user_email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id",
            "order",
            "order_number",
            "user",
            "user_email",
            "method",
            "status",
            "amount",
            "currency",
            "gateway_order_id",
            "gateway_payment_id",
            "failure_reason",
            "created_at",
            "updated_at",
        ]


class PaymentVerifySerializer(serializers.Serializer):
    order_number = serializers.CharField(required=True)
    razorpay_order_id = serializers.CharField(required=True)
    razorpay_payment_id = serializers.CharField(required=True)
    razorpay_signature = serializers.CharField(required=True)


class RefundSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="order.order_number", read_only=True)

    class Meta:
        model = Refund
        fields = [
            "id",
            "payment",
            "order",
            "order_number",
            "return_request",
            "amount",
            "reason",
            "status",
            "gateway_refund_id",
            "processed_by",
            "created_at",
            "updated_at",
        ]
