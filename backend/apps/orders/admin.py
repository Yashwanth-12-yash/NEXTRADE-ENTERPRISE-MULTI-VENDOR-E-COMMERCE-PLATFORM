from django.contrib import admin
from apps.orders.models import Order, OrderItem, ReturnRequest, VendorOrder

admin.site.register(Order)
admin.site.register(VendorOrder)
admin.site.register(OrderItem)
admin.site.register(ReturnRequest)
