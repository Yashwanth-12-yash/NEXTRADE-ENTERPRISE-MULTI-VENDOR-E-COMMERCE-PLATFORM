import uuid
from django.db import models


class Shipment(models.Model):
    """Shipment tracking record per vendor sub-order."""

    class Status(models.TextChoices):
        LABEL_CREATED = "LABEL_CREATED", "Label Created"
        PICKED_UP = "PICKED_UP", "Picked Up"
        IN_TRANSIT = "IN_TRANSIT", "In Transit"
        OUT_FOR_DELIVERY = "OUT_FOR_DELIVERY", "Out for Delivery"
        DELIVERED = "DELIVERED", "Delivered"
        FAILED = "FAILED", "Delivery Failed"

    vendor_order = models.OneToOneField(
        "orders.VendorOrder",
        on_delete=models.CASCADE,
        related_name="shipment",
    )
    carrier = models.CharField(max_length=100, default="NexTrade Express")
    tracking_number = models.CharField(
        max_length=100, unique=True, db_index=True, blank=True
    )
    status = models.CharField(
        max_length=30, choices=Status.choices, default=Status.LABEL_CREATED
    )
    estimated_delivery = models.DateField(null=True, blank=True)
    shipped_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    tracking_events = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "shipments"
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.tracking_number:
            self.tracking_number = f"NTTRK-{uuid.uuid4().hex[:12].upper()}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Shipment<{self.tracking_number}: {self.status}>"
