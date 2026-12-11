from django.db import transaction
from django.db.models import Avg, Count, F
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.accounts.permissions import IsAdminRole
from apps.catalog.models import Product
from apps.orders.models import OrderItem
from apps.reviews.models import Review
from apps.reviews.serializers import ReviewSerializer
from apps.reviews.services import analyze_review_sentiment


class ReviewViewSet(viewsets.ModelViewSet):
    """Product reviews with verified purchase checks and automatic sentiment tagging."""

    serializer_class = ReviewSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve", "helpful"):
            return [permissions.AllowAny()]
        if self.action == "moderate":
            return [IsAdminRole()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        qs = Review.objects.select_related("product", "user")
        user = self.request.user
        product_id = self.request.query_params.get("product")
        vendor_id = self.request.query_params.get("vendor")
        if product_id:
            qs = qs.filter(product_id=product_id)
        if vendor_id:
            qs = qs.filter(product__vendor_id=vendor_id)
        if user.is_authenticated and (user.role == "ADMIN" or user.is_superuser):
            return qs
        if user.is_authenticated and user.role == "VENDOR" and self.request.query_params.get("my_vendor") == "true":
            return qs.filter(product__vendor__user=user)
        return qs.filter(is_approved=True)

    def _sync_product_rating(self, product):
        stats = Review.objects.filter(product=product, is_approved=True).aggregate(
            avg=Avg("rating"), cnt=Count("id")
        )
        product.rating_avg = round(stats["avg"] or 0, 2)
        product.review_count = stats["cnt"] or 0
        product.save(update_fields=["rating_avg", "review_count"])

    @transaction.atomic
    def perform_create(self, serializer):
        product = serializer.validated_data["product"]
        if Review.objects.filter(product=product, user=self.request.user).exists():
            raise ValidationError("You have already reviewed this product.")

        is_verified = OrderItem.objects.filter(
            order__customer=self.request.user,
            product=product,
        ).exclude(order__status="CANCELLED").exists()

        text = f"{serializer.validated_data.get('title', '')} {serializer.validated_data.get('comment', '')}"
        sentiment, score = analyze_review_sentiment(
            text, serializer.validated_data["rating"]
        )
        review = serializer.save(
            user=self.request.user,
            is_verified_purchase=is_verified,
            sentiment=sentiment,
            sentiment_score=score,
        )
        self._sync_product_rating(product)
        return review

    def perform_destroy(self, instance):
        user = self.request.user
        if instance.user != user and not (user.role == "ADMIN" or user.is_superuser):
            raise PermissionDenied("You can only delete your own review.")
        product = instance.product
        instance.delete()
        self._sync_product_rating(product)

    @action(detail=True, methods=["post"], url_path="helpful")
    def helpful(self, request, pk=None):
        review = self.get_object()
        Review.objects.filter(pk=review.pk).update(helpful_count=F("helpful_count") + 1)
        review.refresh_from_db()
        return Response({"helpful_count": review.helpful_count})

    @action(detail=True, methods=["patch"], url_path="moderate")
    def moderate(self, request, pk=None):
        review = self.get_object()
        is_approved = request.data.get("is_approved", True)
        review.is_approved = bool(is_approved)
        review.save(update_fields=["is_approved"])
        self._sync_product_rating(review.product)
        return Response(ReviewSerializer(review).data)
