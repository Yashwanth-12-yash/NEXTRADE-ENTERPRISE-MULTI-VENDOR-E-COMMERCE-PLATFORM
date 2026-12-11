from django.contrib import admin
from apps.recommendations.models import ProductView, SearchHistory

admin.site.register(ProductView)
admin.site.register(SearchHistory)
