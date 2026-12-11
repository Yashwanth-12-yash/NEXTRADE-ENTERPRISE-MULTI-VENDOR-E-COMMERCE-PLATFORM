import django_filters
from django.db.models import F, Q
from django.db.models.functions import Coalesce

from apps.catalog.models import Product


class ProductFilter(django_filters.FilterSet):
    category = django_filters.CharFilter(method="filter_category")
    subcategory = django_filters.CharFilter(method="filter_subcategory")
    brand = django_filters.CharFilter(method="filter_brand")
    vendor = django_filters.CharFilter(method="filter_vendor")
    min_price = django_filters.NumberFilter(method="filter_min_price")
    max_price = django_filters.NumberFilter(method="filter_max_price")
    min_rating = django_filters.NumberFilter(field_name="rating_avg", lookup_expr="gte")
    in_stock = django_filters.BooleanFilter(method="filter_in_stock")
    color = django_filters.CharFilter(field_name="variants__color", lookup_expr="iexact")
    size = django_filters.CharFilter(field_name="variants__size", lookup_expr="iexact")

    class Meta:
        model = Product
        fields = [
            "status",
            "is_featured",
            "is_trending",
            "is_bestseller",
            "is_flash_sale",
        ]

    def filter_category(self, queryset, name, value):
        if value.isdigit():
            return queryset.filter(
                Q(category_id=int(value))
                | Q(subcategory_id=int(value))
                | Q(category__parent_id=int(value))
            )
        return queryset.filter(
            Q(category__slug=value)
            | Q(subcategory__slug=value)
            | Q(category__parent__slug=value)
        )

    def filter_subcategory(self, queryset, name, value):
        if value.isdigit():
            return queryset.filter(subcategory_id=int(value))
        return queryset.filter(subcategory__slug=value)

    def filter_brand(self, queryset, name, value):
        vals = [v.strip() for v in value.split(",") if v.strip()]
        if all(v.isdigit() for v in vals):
            return queryset.filter(brand_id__in=[int(v) for v in vals])
        return queryset.filter(brand__slug__in=vals)

    def filter_vendor(self, queryset, name, value):
        if value.isdigit():
            return queryset.filter(vendor_id=int(value))
        return queryset.filter(vendor__slug=value)

    def filter_min_price(self, queryset, name, value):
        return queryset.annotate(
            calc_price=Coalesce("discount_price", "price")
        ).filter(calc_price__gte=value)

    def filter_max_price(self, queryset, name, value):
        return queryset.annotate(
            calc_price=Coalesce("discount_price", "price")
        ).filter(calc_price__lte=value)

    def filter_in_stock(self, queryset, name, value):
        if value:
            return queryset.filter(
                inventory__quantity__gt=F("inventory__reserved_quantity")
            )
        return queryset
