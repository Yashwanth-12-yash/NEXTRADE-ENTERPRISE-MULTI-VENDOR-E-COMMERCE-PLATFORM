import hashlib
import hmac
import json
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.catalog.models import Brand, Category, Product
from apps.coupons.models import Coupon
from apps.inventory.models import Inventory
from apps.orders.models import Order, VendorOrder
from apps.payments.models import Payment
from apps.vendors.models import VendorCommission, VendorProfile

User = get_user_model()


class NexTradePlatformTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            email="admin@test.com", username="admin_test", password="Password@123"
        )
        self.customer = User.objects.create_user(
            email="cust@test.com", username="cust_test", password="Password@123", role="CUSTOMER"
        )
        self.vendor_a_user = User.objects.create_user(
            email="va@test.com", username="va_test", password="Password@123", role="VENDOR"
        )
        self.vendor_b_user = User.objects.create_user(
            email="vb@test.com", username="vb_test", password="Password@123", role="VENDOR"
        )
        self.vendor_a = VendorProfile.objects.create(
            user=self.vendor_a_user,
            business_name="Vendor Alpha",
            business_email="va@test.com",
            business_phone="9999999991",
            business_address="1 Alpha St",
            approval_status=VendorProfile.ApprovalStatus.APPROVED,
        )
        self.vendor_b = VendorProfile.objects.create(
            user=self.vendor_b_user,
            business_name="Vendor Beta",
            business_email="vb@test.com",
            business_phone="9999999992",
            business_address="2 Beta St",
            approval_status=VendorProfile.ApprovalStatus.APPROVED,
        )

        self.category = Category.objects.create(name="Electronics")
        self.brand = Brand.objects.create(name="NexBrand")

        self.prod_a = Product.objects.create(
            vendor=self.vendor_a,
            category=self.category,
            brand=self.brand,
            name="Alpha Noise Canceling Headphones",
            sku="SKU-ALPHA-1",
            description="High quality headphones",
            price=Decimal("2000.00"),
            discount_price=Decimal("1500.00"),
        )
        Inventory.objects.create(product=self.prod_a, quantity=10)

        self.prod_b = Product.objects.create(
            vendor=self.vendor_b,
            category=self.category,
            brand=self.brand,
            name="Beta Mechanical Keyboard",
            sku="SKU-BETA-1",
            description="Tactile keyboard",
            price=Decimal("3000.00"),
        )
        Inventory.objects.create(product=self.prod_b, quantity=5)

        now = timezone.now()
        self.coupon = Coupon.objects.create(
            code="SAVE10",
            description="10% off",
            discount_type="PERCENTAGE",
            discount_value=Decimal("10.00"),
            min_order_amount=Decimal("500.00"),
            valid_from=now - timedelta(days=1),
            valid_until=now + timedelta(days=30),
        )

    def test_auth_register_login_refresh_and_logout(self):
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "email": "newuser@test.com",
                "username": "newuser",
                "password": "StrongPassword@99",
                "first_name": "New",
                "last_name": "User",
            },
            format="json",
        )
        self.assertEqual(reg.status_code, status.HTTP_201_CREATED)
        self.assertIn("access", reg.data)

        login = self.client.post(
            "/api/v1/auth/login/",
            {"email": "newuser@test.com", "password": "StrongPassword@99"},
            format="json",
        )
        self.assertEqual(login.status_code, status.HTTP_200_OK)
        refresh = login.data["refresh"]

        ref = self.client.post(
            "/api/v1/auth/refresh/", {"refresh": refresh}, format="json"
        )
        self.assertEqual(ref.status_code, status.HTTP_200_OK)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {ref.data['access']}")
        out = self.client.post(
            "/api/v1/auth/logout/", {"refresh": ref.data.get("refresh", refresh)}, format="json"
        )
        self.assertEqual(out.status_code, status.HTTP_200_OK)

    def test_rbac_and_vendor_isolation(self):
        # Customer cannot access Admin analytics
        self.client.force_authenticate(self.customer)
        r = self.client.get("/api/v1/analytics/overview/")
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)

        # Vendor A cannot edit Vendor B's product
        self.client.force_authenticate(self.vendor_a_user)
        r2 = self.client.patch(
            f"/api/v1/products/{self.prod_b.id}/", {"name": "Hijacked"}, format="json"
        )
        self.assertEqual(r2.status_code, status.HTTP_403_FORBIDDEN)

        # Pending vendor cannot publish products
        pending_user = User.objects.create_user(
            email="vp@test.com", username="vp_test", password="Password@123", role="VENDOR"
        )
        VendorProfile.objects.create(
            user=pending_user,
            business_name="Pending Store",
            business_email="vp@test.com",
            business_phone="9999999993",
            business_address="3 St",
            approval_status=VendorProfile.ApprovalStatus.PENDING,
        )
        self.client.force_authenticate(pending_user)
        r3 = self.client.post(
            "/api/v1/products/",
            {
                "category": self.category.id,
                "name": "Unauthorized Item",
                "sku": "UNAUTH-1",
                "description": "Desc",
                "price": "100.00",
            },
            format="json",
        )
        self.assertEqual(r3.status_code, status.HTTP_403_FORBIDDEN)

    def test_cart_stock_validation_and_wishlist_move_to_cart(self):
        self.client.force_authenticate(self.customer)

        # Exceeding stock fails
        over = self.client.post(
            "/api/v1/cart/items/",
            {"product_id": self.prod_b.id, "quantity": 99},
            format="json",
        )
        self.assertEqual(over.status_code, status.HTTP_400_BAD_REQUEST)

        # Add to wishlist then move to cart
        wl = self.client.post(
            "/api/v1/wishlist/items/", {"product_id": self.prod_a.id}, format="json"
        )
        self.assertEqual(wl.status_code, status.HTTP_201_CREATED)
        item_id = wl.data["items"][0]["id"]
        moved = self.client.post(f"/api/v1/wishlist/items/{item_id}/move-to-cart/")
        self.assertEqual(moved.status_code, status.HTTP_200_OK)
        self.assertEqual(moved.data["count"], 0)

        cart = self.client.get("/api/v1/cart/")
        self.assertEqual(cart.data["item_count"], 1)

    def test_multivendor_checkout_split_stock_deduction_and_cancel(self):
        self.client.force_authenticate(self.customer)
        self.client.post(
            "/api/v1/cart/items/", {"product_id": self.prod_a.id, "quantity": 2}, format="json"
        )
        self.client.post(
            "/api/v1/cart/items/", {"product_id": self.prod_b.id, "quantity": 1}, format="json"
        )
        self.client.post("/api/v1/cart/apply-coupon/", {"code": "SAVE10"}, format="json")

        checkout = self.client.post(
            "/api/v1/orders/checkout/",
            {
                "shipping_address": {
                    "full_name": "Alex Mercer",
                    "phone": "9876543210",
                    "address_line1": "123 Market Rd",
                    "city": "Bengaluru",
                    "state": "Karnataka",
                    "postal_code": "560001",
                },
                "payment_method": "COD",
            },
            format="json",
        )
        self.assertEqual(checkout.status_code, status.HTTP_201_CREATED)
        order_num = checkout.data["order"]["order_number"]
        order = Order.objects.get(order_number=order_num)

        # Subtotal: 2*1500 + 1*3000 = 6000.00; 10% coupon = 600.00
        self.assertEqual(order.subtotal, Decimal("6000.00"))
        self.assertEqual(order.discount_amount, Decimal("600.00"))
        self.assertEqual(order.vendor_orders.count(), 2)
        self.assertEqual(VendorCommission.objects.filter(vendor_order__order=order).count(), 2)

        # Stock deducted atomically
        self.prod_a.inventory.refresh_from_db()
        self.prod_b.inventory.refresh_from_db()
        self.assertEqual(self.prod_a.inventory.quantity, 8)
        self.assertEqual(self.prod_b.inventory.quantity, 4)

        # Vendor isolation on VendorOrder
        self.client.force_authenticate(self.vendor_a_user)
        vo_res = self.client.get("/api/v1/orders/vendor-orders/")
        self.assertEqual(len(vo_res.data["results"]), 1)
        self.assertEqual(vo_res.data["results"][0]["vendor"], self.vendor_a.id)

        # Customer cancels order -> stock restored
        self.client.force_authenticate(self.customer)
        cancel_res = self.client.post(
            f"/api/v1/orders/{order_num}/cancel/", {"reason": "Changed mind"}, format="json"
        )
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)
        self.prod_a.inventory.refresh_from_db()
        self.assertEqual(self.prod_a.inventory.quantity, 10)

    def test_payment_unconfigured_razorpay_never_fakes_success_and_webhook_hmac(self):
        self.client.force_authenticate(self.customer)
        self.client.post(
            "/api/v1/cart/items/", {"product_id": self.prod_a.id, "quantity": 1}, format="json"
        )
        # Without Razorpay credentials, checkout with RAZORPAY must fail safely
        res = self.client.post(
            "/api/v1/orders/checkout/",
            {
                "shipping_address": {
                    "full_name": "Alex",
                    "phone": "9876543210",
                    "address_line1": "123 St",
                    "city": "BLR",
                    "state": "KA",
                    "postal_code": "560001",
                },
                "payment_method": "RAZORPAY",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

        # Test webhook signature verification with overridden secret
        order = Order.objects.create(
            customer=self.customer,
            shipping_address={"city": "BLR"},
            payment_method="RAZORPAY",
            subtotal=Decimal("1000.00"),
            grand_total=Decimal("1000.00"),
        )
        payment = Payment.objects.create(
            order=order,
            user=self.customer,
            method="RAZORPAY",
            amount=Decimal("1000.00"),
            gateway_order_id="order_test_123",
        )
        body = json.dumps(
            {
                "event": "payment.captured",
                "payload": {"payment": {"entity": {"id": "pay_abc", "order_id": "order_test_123"}}},
            }
        ).encode("utf-8")

        with override_settings(RAZORPAY_WEBHOOK_SECRET="whsec_test_123"):
            sig = hmac.new(b"whsec_test_123", body, hashlib.sha256).hexdigest()
            self.client.force_authenticate(None)
            ok = self.client.post(
                "/api/v1/payments/webhook/razorpay/",
                data=body,
                content_type="application/json",
                HTTP_X_RAZORPAY_SIGNATURE=sig,
            )
            self.assertEqual(ok.status_code, status.HTTP_200_OK)
            payment.refresh_from_db()
            self.assertEqual(payment.status, Payment.Status.CAPTURED)

    def test_ai_recommendations_reviews_and_assistant(self):
        self.client.force_authenticate(self.customer)
        rev = self.client.post(
            "/api/v1/reviews/",
            {
                "product": self.prod_a.id,
                "rating": 5,
                "title": "Amazing sound",
                "comment": "Superb ANC and premium comfort!",
            },
            format="json",
        )
        self.assertEqual(rev.status_code, status.HTTP_201_CREATED)
        self.assertEqual(rev.data["sentiment"], "POSITIVE")

        sent = self.client.get(f"/api/v1/recommendations/sentiment/{self.prod_a.id}/")
        self.assertEqual(sent.status_code, status.HTTP_200_OK)
        self.assertEqual(sent.data["positive"], 1)

        assist = self.client.post(
            "/api/v1/recommendations/assistant/",
            {"message": "Find me wireless headphones under 2000"},
            format="json",
        )
        self.assertEqual(assist.status_code, status.HTTP_200_OK)
        self.assertTrue(len(assist.data["products"]) >= 1)

        desc = self.client.post(
            "/api/v1/recommendations/generate-description/",
            {"name": "Ultra Earbuds", "category": "Audio", "brand": "Sony", "features": ["ANC", "30h battery"]},
            format="json",
        )
        self.assertEqual(desc.status_code, status.HTTP_200_OK)
        self.assertIn("description", desc.data)
