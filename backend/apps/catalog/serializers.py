from django.db import transaction
from rest_framework import serializers

from apps.accounts.validators import validate_uploaded_image
from apps.catalog.models import Brand, Category, Product, ProductImage, ProductVariant
from apps.inventory.models import Inventory


class CategorySerializer(serializers.ModelSerializer):
    subcategories = serializers.SerializerMethodField()
    product_count = serializers.SerializerMethodField()
    parent_name = serializers.CharField(source="parent.name", read_only=True, default=None)

    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "slug",
            "parent",
            "parent_name",
            "description",
            "image",
            "image_url",
            "is_featured",
            "is_active",
            "display_order",
            "subcategories",
            "product_count",
        ]

    def get_subcategories(self, obj):
        if obj.parent_id is None:
            subs = obj.subcategories.filter(is_active=True)
            return [
                {
                    "id": s.id,
                    "name": s.name,
                    "slug": s.slug,
                    "image_url": s.image_url,
                }
                for s in subs
            ]
        return []

    def get_product_count(self, obj):
        return obj.products.filter(status=Product.Status.ACTIVE).count() + obj.subcategory_products.filter(status=Product.Status.ACTIVE).count()


class BrandSerializer(serializers.ModelSerializer):
    product_count = serializers.SerializerMethodField()

    class Meta:
        model = Brand
        fields = [
            "id",
            "name",
            "slug",
            "logo",
            "logo_url",
            "description",
            "website",
            "is_featured",
            "is_active",
            "product_count",
        ]

    def get_product_count(self, obj):
        return obj.products.filter(status=Product.Status.ACTIVE).count()


class ProductImageSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = ["id", "image", "image_url", "url", "alt_text", "is_primary", "sort_order"]

    def get_url(self, obj):
        if obj.image:
            request = self.context.get("request")
            return request.build_absolute_uri(obj.image.url) if request else obj.image.url
        return obj.image_url

    def validate_image(self, value):
        return validate_uploaded_image(value)


class ProductVariantSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "sku",
            "color",
            "color_hex",
            "size",
            "material",
            "price_override",
            "stock",
            "is_active",
        ]


class InventorySerializer(serializers.ModelSerializer):
    available_quantity = serializers.IntegerField(read_only=True)
    is_low_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = Inventory
        fields = [
            "quantity",
            "reserved_quantity",
            "available_quantity",
            "low_stock_threshold",
            "is_low_stock",
            "warehouse_location",
            "updated_at",
        ]


class ProductListSerializer(serializers.ModelSerializer):
    effective_price = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True
    )
    discount_percentage = serializers.IntegerField(read_only=True)
    primary_image = serializers.SerializerMethodField()
    category_name = serializers.CharField(source="category.name", read_only=True)
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    brand_name = serializers.CharField(source="brand.name", read_only=True, default=None)
    brand_slug = serializers.CharField(source="brand.slug", read_only=True, default=None)
    vendor_name = serializers.CharField(source="vendor.business_name", read_only=True)
    vendor_slug = serializers.CharField(source="vendor.slug", read_only=True)
    stock_available = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "slug",
            "sku",
            "short_description",
            "price",
            "discount_price",
            "effective_price",
            "discount_percentage",
            "primary_image",
            "category",
            "category_name",
            "category_slug",
            "brand",
            "brand_name",
            "brand_slug",
            "vendor",
            "vendor_name",
            "vendor_slug",
            "rating_avg",
            "review_count",
            "sold_count",
            "stock_available",
            "status",
            "is_featured",
            "is_trending",
            "is_bestseller",
            "is_flash_sale",
            "flash_sale_ends_at",
            "created_at",
        ]

    def get_primary_image(self, obj):
        images = list(obj.images.all())
        if not images:
            return None
        primary = next((img for img in images if img.is_primary), images[0])
        if primary.image:
            request = self.context.get("request")
            return request.build_absolute_uri(primary.image.url) if request else primary.image.url
        return primary.image_url

    def get_stock_available(self, obj):
        inv = getattr(obj, "inventory", None)
        return inv.available_quantity if inv else 0


class ProductDetailSerializer(ProductListSerializer):
    images = ProductImageSerializer(many=True, read_only=True)
    variants = ProductVariantSerializer(many=True, read_only=True)
    inventory = InventorySerializer(read_only=True)
    subcategory_name = serializers.CharField(
        source="subcategory.name", read_only=True, default=None
    )

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + [
            "description",
            "subcategory",
            "subcategory_name",
            "specifications",
            "weight",
            "dimensions",
            "warranty",
            "view_count",
            "images",
            "variants",
            "inventory",
            "updated_at",
        ]


class ProductWriteSerializer(serializers.ModelSerializer):
    stock_quantity = serializers.IntegerField(min_value=0, write_only=True, required=False)
    low_stock_threshold = serializers.IntegerField(min_value=0, write_only=True, required=False)
    warehouse_location = serializers.CharField(required=False, allow_blank=True, write_only=True)
    image_urls = serializers.ListField(
        child=serializers.URLField(max_length=500),
        write_only=True,
        required=False,
    )
    variants_data = serializers.ListField(
        child=serializers.DictField(),
        write_only=True,
        required=False,
    )

    class Meta:
        model = Product
        fields = [
            "id",
            "category",
            "subcategory",
            "brand",
            "name",
            "sku",
            "description",
            "short_description",
            "price",
            "discount_price",
            "specifications",
            "weight",
            "dimensions",
            "warranty",
            "status",
            "is_featured",
            "is_trending",
            "is_bestseller",
            "is_flash_sale",
            "flash_sale_ends_at",
            "stock_quantity",
            "low_stock_threshold",
            "warehouse_location",
            "image_urls",
            "variants_data",
        ]

    def validate(self, attrs):
        price = attrs.get("price", getattr(self.instance, "price", None))
        discount_price = attrs.get(
            "discount_price", getattr(self.instance, "discount_price", None)
        )
        if discount_price is not None and price is not None and discount_price >= price:
            raise serializers.ValidationError(
                {"discount_price": "Discount price must be lower than regular price."}
            )
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        stock_qty = validated_data.pop("stock_quantity", 10)
        low_threshold = validated_data.pop("low_stock_threshold", 5)
        warehouse = validated_data.pop("warehouse_location", "Main Fulfillment Center")
        image_urls = validated_data.pop("image_urls", [])
        variants_data = validated_data.pop("variants_data", [])

        product = Product.objects.create(**validated_data)
        Inventory.objects.create(
            product=product,
            quantity=stock_qty,
            low_stock_threshold=low_threshold,
            warehouse_location=warehouse,
        )
        for idx, url in enumerate(image_urls):
            ProductImage.objects.create(
                product=product,
                image_url=url,
                alt_text=product.name,
                is_primary=(idx == 0),
                sort_order=idx,
            )
        for idx, v in enumerate(variants_data):
            ProductVariant.objects.create(
                product=product,
                sku=v.get("sku") or f"{product.sku}-V{idx + 1}",
                color=v.get("color", ""),
                color_hex=v.get("color_hex", ""),
                size=v.get("size", ""),
                material=v.get("material", ""),
                price_override=v.get("price_override"),
                stock=v.get("stock", stock_qty),
            )
        return product

    @transaction.atomic
    def update(self, instance, validated_data):
        stock_qty = validated_data.pop("stock_quantity", None)
        low_threshold = validated_data.pop("low_stock_threshold", None)
        warehouse = validated_data.pop("warehouse_location", None)
        image_urls = validated_data.pop("image_urls", None)
        variants_data = validated_data.pop("variants_data", None)

        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()

        inv, _ = Inventory.objects.get_or_create(product=instance)
        if stock_qty is not None:
            inv.quantity = stock_qty
        if low_threshold is not None:
            inv.low_stock_threshold = low_threshold
        if warehouse is not None:
            inv.warehouse_location = warehouse
        inv.save()

        if image_urls is not None:
            instance.images.all().delete()
            for idx, url in enumerate(image_urls):
                ProductImage.objects.create(
                    product=instance,
                    image_url=url,
                    alt_text=instance.name,
                    is_primary=(idx == 0),
                    sort_order=idx,
                )

        if variants_data is not None:
            instance.variants.all().delete()
            for idx, v in enumerate(variants_data):
                ProductVariant.objects.create(
                    product=instance,
                    sku=v.get("sku") or f"{instance.sku}-V{idx + 1}",
                    color=v.get("color", ""),
                    color_hex=v.get("color_hex", ""),
                    size=v.get("size", ""),
                    material=v.get("material", ""),
                    price_override=v.get("price_override"),
                    stock=v.get("stock", inv.quantity),
                )
        return instance
