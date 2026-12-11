from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.orders.views import (
    CheckoutView,
    OrderViewSet,
    ReturnRequestViewSet,
    VendorOrderViewSet,
)

router = DefaultRouter()
router.register("vendor-orders", VendorOrderViewSet, basename="vendor-order")
router.register("returns", ReturnRequestViewSet, basename="return-request")
router.register("", OrderViewSet, basename="order")

urlpatterns = [
    path("checkout/", CheckoutView.as_view(), name="checkout"),
    path("", include(router.urls)),
]
