from django.contrib import admin
from apps.coupons.models import Coupon, CouponUsage

admin.site.register(Coupon)
admin.site.register(CouponUsage)
