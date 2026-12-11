from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from apps.accounts.models import Address, CustomerProfile
from apps.accounts.validators import validate_uploaded_image
from apps.cart.models import Cart
from apps.wishlist.models import Wishlist

User = get_user_model()


class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        fields = [
            "id",
            "label",
            "full_name",
            "phone",
            "address_line1",
            "address_line2",
            "city",
            "state",
            "postal_code",
            "country",
            "is_default",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class CustomerProfileSerializer(serializers.ModelSerializer):
    profile_image = serializers.ImageField(required=False, allow_null=True)

    class Meta:
        model = CustomerProfile
        fields = [
            "profile_image",
            "date_of_birth",
            "gender",
            "preferred_currency",
            "newsletter_subscribed",
        ]

    def validate_profile_image(self, value):
        return validate_uploaded_image(value)


class UserSerializer(serializers.ModelSerializer):
    customer_profile = CustomerProfileSerializer(read_only=True)
    vendor_status = serializers.SerializerMethodField()
    vendor_id = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "username",
            "first_name",
            "last_name",
            "phone",
            "role",
            "is_verified",
            "is_active",
            "created_at",
            "customer_profile",
            "vendor_status",
            "vendor_id",
        ]
        read_only_fields = ["id", "email", "role", "is_verified", "created_at"]

    def get_vendor_status(self, obj):
        vp = getattr(obj, "vendor_profile", None)
        return vp.approval_status if vp else None

    def get_vendor_id(self, obj):
        vp = getattr(obj, "vendor_profile", None)
        return vp.id if vp else None


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True, required=False)
    role = serializers.ChoiceField(
        choices=[("CUSTOMER", "Customer"), ("VENDOR", "Vendor")],
        default="CUSTOMER",
    )

    class Meta:
        model = User
        fields = [
            "email",
            "username",
            "password",
            "password_confirm",
            "first_name",
            "last_name",
            "phone",
            "role",
        ]

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate(self, attrs):
        pwd_confirm = attrs.pop("password_confirm", None)
        if pwd_confirm is not None and attrs["password"] != pwd_confirm:
            raise serializers.ValidationError(
                {"password_confirm": "Passwords do not match."}
            )
        return attrs

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User.objects.create_user(password=password, **validated_data)
        CustomerProfile.objects.get_or_create(user=user)
        Cart.objects.get_or_create(user=user)
        Wishlist.objects.get_or_create(user=user)
        return user


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Issues JWT tokens along with serialized user payload."""

    username_field = User.USERNAME_FIELD

    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user, context=self.context).data
        return data


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, min_length=8)

    def validate_new_password(self, value):
        validate_password(value)
        return value


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField(required=True)


class ResetPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField(required=True)
    token = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, min_length=8)

    def validate_new_password(self, value):
        validate_password(value)
        return value


class UserProfileUpdateSerializer(serializers.ModelSerializer):
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    gender = serializers.CharField(required=False, allow_blank=True)
    preferred_currency = serializers.CharField(required=False)
    newsletter_subscribed = serializers.BooleanField(required=False)
    profile_image = serializers.ImageField(required=False, allow_null=True)

    class Meta:
        model = User
        fields = [
            "username",
            "first_name",
            "last_name",
            "phone",
            "date_of_birth",
            "gender",
            "preferred_currency",
            "newsletter_subscribed",
            "profile_image",
        ]

    def validate_profile_image(self, value):
        return validate_uploaded_image(value)

    def update(self, instance, validated_data):
        profile_fields = [
            "date_of_birth",
            "gender",
            "preferred_currency",
            "newsletter_subscribed",
            "profile_image",
        ]
        profile_data = {
            f: validated_data.pop(f)
            for f in profile_fields
            if f in validated_data
        }
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()

        profile, _ = CustomerProfile.objects.get_or_create(user=instance)
        for attr, val in profile_data.items():
            setattr(profile, attr, val)
        profile.save()
        return instance
