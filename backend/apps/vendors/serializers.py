from rest_framework import serializers

from apps.accounts.validators import validate_uploaded_image
from apps.vendors.models import VendorCommission, VendorProfile


class VendorPublicSerializer(serializers.ModelSerializer):
    product_count = serializers.SerializerMethodField()

    class Meta:
        model = VendorProfile
        fields = [
            "id",
            "business_name",
            "slug",
            "business_description",
            "city",
            "state",
            "country",
            "logo",
            "rating",
            "total_sales",
            "approval_status",
            "created_at",
            "product_count",
        ]

    def get_product_count(self, obj):
        return obj.products.filter(status="ACTIVE").count()


class VendorProfileSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source="user.email", read_only=True)
    logo = serializers.ImageField(required=False, allow_null=True)

    class Meta:
        model = VendorProfile
        fields = [
            "id",
            "user",
            "user_email",
            "business_name",
            "slug",
            "business_email",
            "business_phone",
            "business_address",
            "city",
            "state",
            "country",
            "business_description",
            "logo",
            "verification_document",
            "tax_id",
            "approval_status",
            "rejection_reason",
            "commission_rate",
            "rating",
            "total_sales",
            "approved_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "user",
            "slug",
            "approval_status",
            "rejection_reason",
            "commission_rate",
            "rating",
            "total_sales",
            "approved_at",
            "created_at",
            "updated_at",
        ]

    def validate_logo(self, value):
        return validate_uploaded_image(value)


class VendorRegistrationSerializer(serializers.ModelSerializer):
    logo = serializers.ImageField(required=False, allow_null=True)

    class Meta:
        model = VendorProfile
        fields = [
            "business_name",
            "business_email",
            "business_phone",
            "business_address",
            "city",
            "state",
            "country",
            "business_description",
            "logo",
            "verification_document",
            "tax_id",
        ]

    def validate_logo(self, value):
        return validate_uploaded_image(value)


class VendorApprovalSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=["APPROVE", "REJECT", "SUSPEND"])
    reason = serializers.CharField(required=False, allow_blank=True)
    commission_rate = serializers.DecimalField(
        max_digits=5, decimal_places=4, required=False
    )


class VendorCommissionSerializer(serializers.ModelSerializer):
    vendor_order_number = serializers.CharField(
        source="vendor_order.vendor_order_number", read_only=True
    )
    order_number = serializers.CharField(
        source="vendor_order.order.order_number", read_only=True
    )
    vendor_name = serializers.CharField(
        source="vendor.business_name", read_only=True
    )

    class Meta:
        model = VendorCommission
        fields = [
            "id",
            "vendor",
            "vendor_name",
            "vendor_order",
            "vendor_order_number",
            "order_number",
            "gross_amount",
            "commission_rate",
            "commission_amount",
            "net_payout",
            "payout_status",
            "settled_at",
            "created_at",
        ]
