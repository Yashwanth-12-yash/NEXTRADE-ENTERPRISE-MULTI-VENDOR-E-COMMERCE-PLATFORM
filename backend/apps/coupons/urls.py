from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.coupons.views import CouponViewSet

router = DefaultRouter()
router.register("", CouponViewSet, basename="coupon")
urlpatterns = [path("", include(router.urls))]
