from decimal import Decimal
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.permissions import IsAdminRole
from apps.coupons.models import Coupon
from apps.coupons.serializers import CouponSerializer, CouponValidateSerializer
from apps.coupons.services import validate_and_calculate_coupon


class CouponViewSet(viewsets.ModelViewSet):
    """Coupon listing, backend validation, and Admin CRUD."""

    queryset = Coupon.objects.all()
    serializer_class = CouponSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve", "validate"):
            return [permissions.IsAuthenticated()]
        return [IsAdminRole()]

    def get_queryset(self):
        user = self.request.user
        if user.is_authenticated and (user.role == "ADMIN" or user.is_superuser):
            return Coupon.objects.all()
        now = timezone.now()
        return Coupon.objects.filter(
            is_active=True, valid_from__lte=now, valid_until__gte=now
        )

    @action(detail=False, methods=["post"], url_path="validate")
    def validate(self, request):
        serializer = CouponValidateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        code = serializer.validated_data["code"]
        subtotal = serializer.validated_data.get("subtotal")
        if subtotal is None:
            cart = getattr(request.user, "cart", None)
            if cart:
                subtotal = sum((item.line_total for item in cart.items.all()), Decimal("0.00"))
            else:
                subtotal = Decimal("0.00")

        coupon, discount, error = validate_and_calculate_coupon(
            code, subtotal, user=request.user
        )
        if error:
            return Response({"valid": False, "detail": error}, status=status.HTTP_400_BAD_REQUEST)
        return Response(
            {
                "valid": True,
                "code": coupon.code,
                "discount_type": coupon.discount_type,
                "discount_value": str(coupon.discount_value),
                "discount_amount": str(discount),
                "description": coupon.description,
            }
        )
