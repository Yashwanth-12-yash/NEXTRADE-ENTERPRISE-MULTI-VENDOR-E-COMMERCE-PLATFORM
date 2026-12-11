from decimal import Decimal
from django.conf import settings
from django.db import models
from django.utils.text import slugify


class VendorProfile(models.Model):
    """Seller store profile requiring admin approval before publishing products."""

    class ApprovalStatus(models.TextChoices):
        PENDING = "PENDING", "Pending Review"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"
        SUSPENDED = "SUSPENDED", "Suspended"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="vendor_profile",
    )
    business_name = models.CharField(max_length=200, unique=True, db_index=True)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    business_email = models.EmailField()
    business_phone = models.CharField(max_length=20)
    business_address = models.TextField()
    city = models.CharField(max_length=100, blank=True)
    state = models.CharField(max_length=100, blank=True)
    country = models.CharField(max_length=100, default="India")
    business_description = models.TextField(blank=True)
    logo = models.ImageField(upload_to="vendors/logos/", blank=True, null=True)
    verification_document = models.FileField(
        upload_to="vendors/docs/", blank=True, null=True
    )
    tax_id = models.CharField(max_length=64, blank=True)
    approval_status = models.CharField(
        max_length=20,
        choices=ApprovalStatus.choices,
        default=ApprovalStatus.PENDING,
        db_index=True,
    )
    rejection_reason = models.TextField(blank=True)
    commission_rate = models.DecimalField(
        max_digits=5, decimal_places=4, default=Decimal("0.1000")
    )
    rating = models.DecimalField(
        max_digits=3, decimal_places=2, default=Decimal("0.00")
    )
    total_sales = models.DecimalField(
        max_digits=12, decimal_places=2, default=Decimal("0.00")
    )
    approved_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vendor_profiles"
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.business_name) or "vendor"
            slug = base
            counter = 1
            while VendorProfile.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug = f"{base}-{counter}"
                counter += 1
            self.slug = slug
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.business_name} ({self.approval_status})"


class VendorCommission(models.Model):
    """Tracks marketplace commission and net vendor payout per vendor sub-order."""

    class PayoutStatus(models.TextChoices):
        PENDING = "PENDING", "Pending"
        SETTLED = "SETTLED", "Settled"
        HELD = "HELD", "Held"

    vendor = models.ForeignKey(
        VendorProfile, on_delete=models.CASCADE, related_name="commissions"
    )
    vendor_order = models.OneToOneField(
        "orders.VendorOrder",
        on_delete=models.CASCADE,
        related_name="commission_record",
    )
    gross_amount = models.DecimalField(max_digits=12, decimal_places=2)
    commission_rate = models.DecimalField(max_digits=5, decimal_places=4)
    commission_amount = models.DecimalField(max_digits=12, decimal_places=2)
    net_payout = models.DecimalField(max_digits=12, decimal_places=2)
    payout_status = models.CharField(
        max_length=20,
        choices=PayoutStatus.choices,
        default=PayoutStatus.PENDING,
        db_index=True,
    )
    settled_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vendor_commissions"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Commission<{self.vendor.business_name}: {self.commission_amount}>"
