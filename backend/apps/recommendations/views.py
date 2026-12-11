from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.viewsets import ViewSet

from apps.catalog.models import Product
from apps.catalog.serializers import ProductListSerializer
from apps.recommendations.models import ProductView
from apps.recommendations.services import (
    generate_product_description,
    get_frequently_bought_together,
    get_personalized_recommendations,
    get_review_sentiment_summary,
    get_similar_products,
    shopping_assistant_reply,
    smart_search_products,
)


class RecommendationViewSet(ViewSet):
    """Progressive AI-ready recommendations, smart search, assistant, and sentiment APIs."""

    permission_classes = [permissions.AllowAny]

    @action(detail=False, methods=["get"], url_path="personalized")
    def personalized(self, request):
        limit = min(int(request.query_params.get("limit", 8)), 24)
        products = get_personalized_recommendations(request.user, limit=limit)
        return Response(
            ProductListSerializer(products, many=True, context={"request": request}).data
        )

    @action(detail=False, methods=["get"], url_path="similar/(?P<product_id>[^/.]+)")
    def similar(self, request, product_id=None):
        product = get_object_or_404(Product, pk=product_id)
        products = get_similar_products(product, limit=6)
        return Response(
            ProductListSerializer(products, many=True, context={"request": request}).data
        )

    @action(detail=False, methods=["get"], url_path="frequently-bought-together/(?P<product_id>[^/.]+)")
    def frequently_bought_together(self, request, product_id=None):
        product = get_object_or_404(Product, pk=product_id)
        products = get_frequently_bought_together(product, limit=4)
        return Response(
            ProductListSerializer(products, many=True, context={"request": request}).data
        )

    @action(detail=False, methods=["get"], url_path="smart-search")
    def smart_search(self, request):
        q = request.query_params.get("q", "")
        products = smart_search_products(q, limit=20)
        return Response(
            {
                "query": q,
                "count": len(products),
                "results": ProductListSerializer(
                    products, many=True, context={"request": request}
                ).data,
            }
        )

    @action(detail=False, methods=["post"], url_path="assistant")
    def assistant(self, request):
        message = request.data.get("message", "").strip()
        if not message:
            return Response(
                {"detail": "Please enter a question or shopping request."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        reply, products = shopping_assistant_reply(message, user=request.user)
        return Response(
            {
                "reply": reply,
                "products": ProductListSerializer(
                    products, many=True, context={"request": request}
                ).data,
            }
        )

    @action(
        detail=False,
        methods=["post"],
        url_path="generate-description",
        permission_classes=[permissions.IsAuthenticated],
    )
    def generate_description(self, request):
        name = request.data.get("name", "").strip()
        if not name:
            return Response(
                {"detail": "Product name is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        result = generate_product_description(
            name=name,
            category=request.data.get("category", ""),
            brand=request.data.get("brand", ""),
            key_features=request.data.get("features", []),
        )
        return Response(result)

    @action(detail=False, methods=["get"], url_path="sentiment/(?P<product_id>[^/.]+)")
    def sentiment(self, request, product_id=None):
        product = get_object_or_404(Product, pk=product_id)
        return Response(get_review_sentiment_summary(product))

    @action(detail=False, methods=["get"], url_path="recently-viewed")
    def recently_viewed(self, request):
        if request.user.is_authenticated:
            views = (
                ProductView.objects.filter(user=request.user)
                .select_related("product")
                .order_by("-viewed_at")[:20]
            )
        else:
            session_key = request.META.get("HTTP_X_SESSION_ID", "")
            if not session_key:
                return Response([])
            views = (
                ProductView.objects.filter(session_key=session_key)
                .select_related("product")
                .order_by("-viewed_at")[:20]
            )
        seen = set()
        ordered_products = []
        for v in views:
            if v.product_id not in seen and v.product.status == Product.Status.ACTIVE:
                seen.add(v.product_id)
                ordered_products.append(v.product)
            if len(ordered_products) >= 8:
                break
        return Response(
            ProductListSerializer(
                ordered_products, many=True, context={"request": request}
            ).data
        )
