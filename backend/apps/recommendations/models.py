from django.conf import settings
from django.db import models


class ProductView(models.Model):
    """Tracks recently viewed products for personalized recommendations."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="product_views",
    )
    session_key = models.CharField(max_length=64, blank=True, db_index=True)
    product = models.ForeignKey(
        "catalog.Product", on_delete=models.CASCADE, related_name="views"
    )
    viewed_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "product_views"
        ordering = ["-viewed_at"]
        indexes = [models.Index(fields=["user", "-viewed_at"])]

    def __str__(self):
        return f"View<{self.product.sku}>"


class SearchHistory(models.Model):
    """Captures search queries for autocomplete and recommendation signals."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="search_history",
    )
    session_key = models.CharField(max_length=64, blank=True, db_index=True)
    query = models.CharField(max_length=255, db_index=True)
    results_count = models.PositiveIntegerField(default=0)
    searched_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "search_history"
        ordering = ["-searched_at"]

    def __str__(self):
        return f"Search<{self.query}>"
