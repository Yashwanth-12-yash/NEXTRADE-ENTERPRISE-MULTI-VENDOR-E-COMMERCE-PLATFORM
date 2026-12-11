from rest_framework import serializers

from apps.orders.models import Order, OrderItem, ReturnRequest, VendorOrder
from apps.shipping.models import Shipment


class ShipmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shipment
        fields = [
            "id",
            "carrier",
            "tracking_number",
            "status",
            "estimated_delivery",
            "shipped_at",
            "delivered_at",
            "tracking_events",
            "updated_at",
        ]


class OrderItemSerializer(serializers.ModelSerializer):
    vendor_name = serializers.CharField(
        source="vendor.business_name", read_only=True
    )
    product_slug = serializers.CharField(source="product.slug", read_only=True)

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product",
            "product_slug",
            "variant",
            "vendor",
            "vendor_name",
            "product_name",
            "sku",
            "variant_info",
            "unit_price",
            "quantity",
            "line_total",
        ]


class VendorOrderSerializer(serializers.ModelSerializer):
    vendor_name = serializers.CharField(
        source="vendor.business_name", read_only=True
    )
    order_number = serializers.CharField(
        source="order.order_number", read_only=True
    )
    customer_email = serializers.EmailField(
        source="order.customer.email", read_only=True
    )
    shipping_address = serializers.JSONField(
        source="order.shipping_address", read_only=True
    )
    items = OrderItemSerializer(many=True, read_only=True)
    shipment = ShipmentSerializer(read_only=True)

    class Meta:
        model = VendorOrder
        fields = [
            "id",
            "order",
            "order_number",
            "vendor",
            "vendor_name",
            "vendor_order_number",
            "status",
            "subtotal",
            "shipping_fee",
            "tax_amount",
            "total_amount",
            "customer_email",
            "shipping_address",
            "items",
            "shipment",
            "created_at",
            "updated_at",
        ]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    vendor_orders = VendorOrderSerializer(many=True, read_only=True)
    customer_email = serializers.EmailField(
        source="customer.email", read_only=True
    )

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer",
            "customer_email",
            "shipping_address",
            "status",
            "payment_method",
            "payment_status",
            "subtotal",
            "discount_amount",
            "shipping_fee",
            "tax_amount",
            "grand_total",
            "coupon_code",
            "notes",
            "cancelled_reason",
            "items",
            "vendor_orders",
            "created_at",
            "updated_at",
        ]


class CheckoutSerializer(serializers.Serializer):
    address_id = serializers.IntegerField(required=False, allow_null=True)
    shipping_address = serializers.DictField(required=False)
    payment_method = serializers.ChoiceField(
        choices=[("COD", "Cash on Delivery"), ("RAZORPAY", "Razorpay")],
        default="COD",
    )
    coupon_code = serializers.CharField(required=False, allow_blank=True)
    notes = serializers.CharField(required=False, allow_blank=True)


class ReturnRequestSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(
        source="order.order_number", read_only=True
    )
    customer_email = serializers.EmailField(
        source="customer.email", read_only=True
    )

    class Meta:
        model = ReturnRequest
        fields = [
            "id",
            "order",
            "order_number",
            "vendor_order",
            "customer",
            "customer_email",
            "reason",
            "status",
            "admin_notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "customer", "status", "admin_notes", "created_at", "updated_at"]
