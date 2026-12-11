from django.contrib import admin
from apps.catalog.models import Brand, Category, Product, ProductImage, ProductVariant
from apps.inventory.models import Inventory

admin.site.register(Category)
admin.site.register(Brand)
admin.site.register(Product)
admin.site.register(ProductImage)
admin.site.register(ProductVariant)
admin.site.register(Inventory)
