from django.contrib import admin
from apps.vendors.models import VendorCommission, VendorProfile

admin.site.register(VendorProfile)
admin.site.register(VendorCommission)
