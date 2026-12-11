from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP

from django.conf import settings
from django.db import transaction
from django.db.models import F
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Address
from apps.accounts.permissions import IsAdminRole, IsVendor
from apps.analytics.utils import log_audit
from apps.cart.models import Cart
from apps.catalog.models import Product, ProductVariant
from apps.coupons.models import Coupon, CouponUsage
from apps.coupons.services import validate_and_calculate_coupon
from apps.inventory.models import Inventory
from apps.notifications.models import Notification
from apps.orders.models import Order, OrderItem, OrderStatus, ReturnRequest, VendorOrder
from apps.orders.serializers import (
    CheckoutSerializer,
    OrderSerializer,
    ReturnRequestSerializer,
    VendorOrderSerializer,
)
from apps.payments.models import Payment, Refund
from apps.payments.services import PaymentGatewayError, PaymentService
from apps.shipping.models import Shipment
from apps.vendors.models import VendorCommission, VendorProfile


class CheckoutView(APIView):
    """Transactional multi-vendor checkout with stock locking."""

    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        cart, _ = Cart.objects.get_or_create(user=request.user)
        cart_items = list(
            cart.items.select_related("product", "product__vendor", "variant").order_by(
                "product_id"
            )
        )
        if not cart_items:
            return Response(
                {"detail": "Your shopping cart is empty."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Resolve shipping address snapshot
        address_snapshot = None
        if data.get("address_id"):
            addr = get_object_or_404(Address, pk=data["address_id"], user=request.user)
            address_snapshot = {
                "full_name": addr.full_name,
                "phone": addr.phone,
                "address_line1": addr.address_line1,
                "address_line2": addr.address_line2,
                "city": addr.city,
                "state": addr.state,
                "postal_code": addr.postal_code,
                "country": addr.country,
            }
        elif data.get("shipping_address"):
            addr_in = data["shipping_address"]
            required = ["full_name", "phone", "address_line1", "city", "state", "postal_code"]
            missing = [k for k in required if not addr_in.get(k)]
            if missing:
                return Response(
                    {"detail": f"Missing shipping address fields: {', '.join(missing)}"},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            address_snapshot = {
                "full_name": addr_in["full_name"],
                "phone": addr_in["phone"],
                "address_line1": addr_in["address_line1"],
                "address_line2": addr_in.get("address_line2", ""),
                "city": addr_in["city"],
                "state": addr_in["state"],
                "postal_code": addr_in["postal_code"],
                "country": addr_in.get("country", "India"),
            }
        else:
            return Response(
                {"detail": "Either address_id or shipping_address is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Lock inventory and variant rows in deterministic order to prevent overselling
        product_ids = sorted({item.product_id for item in cart_items})
        inventories = {
            inv.product_id: inv
            for inv in Inventory.objects.select_for_update().filter(
                product_id__in=product_ids
            )
        }
        variant_ids = sorted({item.variant_id for item in cart_items if item.variant_id})
        variants = (
            {
                v.id: v
                for v in ProductVariant.objects.select_for_update().filter(
                    id__in=variant_ids
                )
            }
            if variant_ids
            else {}
        )

        subtotal = Decimal("0.00")
        vendor_groups = defaultdict(list)

        for item in cart_items:
            if item.product.status != Product.Status.ACTIVE:
                raise ValidationError(
                    f"Product '{item.product.name}' is no longer available."
                )
            inv = inventories.get(item.product_id)
            if item.variant_id:
                var = variants.get(item.variant_id)
                if not var or var.stock < item.quantity:
                    raise ValidationError(
                        f"Insufficient variant stock for '{item.product.name}'."
                    )
            else:
                if not inv or inv.available_quantity < item.quantity:
                    raise ValidationError(
                        f"Insufficient stock for '{item.product.name}'."
                    )
            subtotal += item.unit_price * item.quantity
            vendor_groups[item.product.vendor_id].append(item)

        coupon_code = data.get("coupon_code") or cart.coupon_code
        coupon = None
        coupon_discount = Decimal("0.00")
        if coupon_code:
            coupon, coupon_discount, err = validate_and_calculate_coupon(
                coupon_code, subtotal, user=request.user
            )
            if err:
                raise ValidationError({"coupon_code": err})
            coupon = Coupon.objects.select_for_update().get(pk=coupon.pk)

        taxable = max(Decimal("0.00"), subtotal - coupon_discount)
        free_threshold = Decimal(str(settings.FREE_SHIPPING_THRESHOLD))
        flat_shipping = Decimal(str(settings.FLAT_SHIPPING_FEE))
        shipping_fee = (
            Decimal("0.00") if taxable >= free_threshold else flat_shipping
        )
        tax_rate = Decimal(str(settings.DEFAULT_TAX_RATE))
        tax_amount = (taxable * tax_rate).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        grand_total = (taxable + shipping_fee + tax_amount).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )

        payment_method = data["payment_method"]
        order = Order.objects.create(
            customer=request.user,
            shipping_address=address_snapshot,
            status=(
                OrderStatus.CONFIRMED
                if payment_method == Order.PaymentMethod.COD
                else OrderStatus.PENDING
            ),
            payment_method=payment_method,
            payment_status=Order.PaymentStatus.PENDING,
            subtotal=subtotal.quantize(Decimal("0.01")),
            discount_amount=coupon_discount.quantize(Decimal("0.01")),
            shipping_fee=shipping_fee.quantize(Decimal("0.01")),
            tax_amount=tax_amount,
            grand_total=grand_total,
            coupon_code=coupon.code if coupon else "",
            notes=data.get("notes", ""),
        )

        # Split into per-vendor sub-orders, items, shipments, and commissions
        vendor_count = len(vendor_groups)
        per_vendor_shipping = (
            (shipping_fee / vendor_count).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            if vendor_count > 0
            else Decimal("0.00")
        )

        for idx, (vendor_id, items) in enumerate(vendor_groups.items()):
            vendor = VendorProfile.objects.get(pk=vendor_id)
            v_subtotal = sum((i.unit_price * i.quantity for i in items), Decimal("0.00"))
            share_ratio = (v_subtotal / subtotal) if subtotal > 0 else Decimal("0.00")
            v_tax = (tax_amount * share_ratio).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )
            v_ship = per_vendor_shipping if idx == 0 or shipping_fee > 0 else Decimal("0.00")
            v_total = (v_subtotal + v_tax + v_ship).quantize(Decimal("0.01"))

            vendor_order = VendorOrder.objects.create(
                order=order,
                vendor=vendor,
                status=OrderStatus.PENDING,
                subtotal=v_subtotal.quantize(Decimal("0.01")),
                shipping_fee=v_ship,
                tax_amount=v_tax,
                total_amount=v_total,
            )

            for item in items:
                variant_info = ""
                if item.variant:
                    variant_info = " / ".join(
                        p for p in [item.variant.color, item.variant.size, item.variant.material] if p
                    )
                OrderItem.objects.create(
                    order=order,
                    vendor_order=vendor_order,
                    vendor=vendor,
                    product=item.product,
                    variant=item.variant,
                    product_name=item.product.name,
                    sku=item.variant.sku if item.variant else item.product.sku,
                    variant_info=variant_info,
                    unit_price=item.unit_price,
                    quantity=item.quantity,
                    line_total=(item.unit_price * item.quantity).quantize(Decimal("0.01")),
                )
                # Deduct stock atomically
                if item.variant_id:
                    var = variants[item.variant_id]
                    var.stock = max(0, var.stock - item.quantity)
                    var.save(update_fields=["stock"])
                inv = inventories.get(item.product_id)
                if inv:
                    inv.quantity = max(0, inv.quantity - item.quantity)
                    inv.save(update_fields=["quantity", "updated_at"])
                    if inv.available_quantity == 0:
                        Product.objects.filter(pk=item.product_id).update(
                            status=Product.Status.OUT_OF_STOCK
                        )
                Product.objects.filter(pk=item.product_id).update(
                    sold_count=F("sold_count") + item.quantity
                )

            Shipment.objects.create(
                vendor_order=vendor_order,
                carrier="NexTrade Express",
                status=Shipment.Status.LABEL_CREATED,
                tracking_events=[
                    {
                        "status": "LABEL_CREATED",
                        "timestamp": timezone.now().isoformat(),
                        "description": "Order received and shipping label generated.",
                    }
                ],
            )

            commission_amt = (v_subtotal * vendor.commission_rate).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )
            net_payout = (v_subtotal - commission_amt).quantize(Decimal("0.01"))
            VendorCommission.objects.create(
                vendor=vendor,
                vendor_order=vendor_order,
                gross_amount=v_subtotal,
                commission_rate=vendor.commission_rate,
                commission_amount=commission_amt,
                net_payout=net_payout,
            )
            VendorProfile.objects.filter(pk=vendor.pk).update(
                total_sales=F("total_sales") + v_subtotal
            )
            Notification.objects.create(
                user=vendor.user,
                title=f"New Order {vendor_order.vendor_order_number}",
                message=f"You received a new order worth {v_total} ({len(items)} item(s)).",
                category="ORDER",
                link="/vendor/orders",
            )

        if coupon:
            Coupon.objects.filter(pk=coupon.pk).update(used_count=F("used_count") + 1)
            CouponUsage.objects.create(
                coupon=coupon,
                user=request.user,
                order=order,
                discount_applied=coupon_discount,
            )

        # Payment initialization
        gateway_payload = {}
        try:
            payment, gateway_payload = PaymentService.initiate_payment(
                order=order, user=request.user, method=payment_method
            )
        except PaymentGatewayError as exc:
            # Rollback atomic transaction if online gateway isn't configured
            raise ValidationError({"payment_method": str(exc)})

        # Clear cart
        cart.items.all().delete()
        cart.coupon_code = ""
        cart.save(update_fields=["coupon_code"])

        Notification.objects.create(
            user=request.user,
            title=f"Order {order.order_number} Placed",
            message=f"Thank you for shopping with NEXTRADE! Total: {order.grand_total}.",
            category="ORDER",
            link=f"/orders/{order.order_number}",
        )
        log_audit(
            request,
            request.user,
            "ORDER_PLACED",
            "Order",
            order.order_number,
            {"grand_total": str(order.grand_total), "method": payment_method},
        )

        return Response(
            {
                "order": OrderSerializer(order, context={"request": request}).data,
                "payment": {
                    "id": payment.id,
                    "method": payment.method,
                    "status": payment.status,
                    "gateway": gateway_payload,
                },
            },
            status=status.HTTP_201_CREATED,
        )


class OrderViewSet(viewsets.ReadOnlyModelViewSet):
    """Customer order history, tracking, invoice, cancellation, and return requests."""

    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = Order.objects.prefetch_related(
            "items", "vendor_orders__items", "vendor_orders__shipment", "vendor_orders__vendor"
        ).select_related("customer")
        if user.role == "ADMIN" or user.is_superuser:
            return qs
        return qs.filter(customer=user)

    def get_object(self):
        lookup = self.kwargs.get("pk")
        qs = self.get_queryset()
        if str(lookup).isdigit():
            return get_object_or_404(qs, pk=int(lookup))
        return get_object_or_404(qs, order_number=lookup)

    @action(detail=True, methods=["post"], url_path="cancel")
    @transaction.atomic
    def cancel(self, request, pk=None):
        order = self.get_object()
        if order.status in (
            OrderStatus.SHIPPED,
            OrderStatus.OUT_FOR_DELIVERY,
            OrderStatus.DELIVERED,
            OrderStatus.CANCELLED,
            OrderStatus.REFUNDED,
        ):
            return Response(
                {"detail": f"Cannot cancel an order in {order.status} status."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reason = request.data.get("reason", "Cancelled by customer")
        order.status = OrderStatus.CANCELLED
        order.cancelled_reason = reason
        order.save(update_fields=["status", "cancelled_reason", "updated_at"])
        order.vendor_orders.update(status=OrderStatus.CANCELLED)

        # Restore inventory
        for item in order.items.select_related("product", "variant"):
            inv = Inventory.objects.select_for_update().filter(product=item.product).first()
            if inv:
                inv.quantity += item.quantity
                inv.save(update_fields=["quantity", "updated_at"])
            if item.variant:
                var = ProductVariant.objects.select_for_update().filter(pk=item.variant_id).first()
                if var:
                    var.stock += item.quantity
                    var.save(update_fields=["stock"])
            if item.product.status == Product.Status.OUT_OF_STOCK:
                Product.objects.filter(pk=item.product_id).update(status=Product.Status.ACTIVE)

        paid_payment = order.payments.filter(status=Payment.Status.CAPTURED).first()
        if paid_payment:
            Refund.objects.create(
                payment=paid_payment,
                order=order,
                amount=paid_payment.amount,
                reason=f"Order cancelled: {reason}",
                status=Refund.Status.PENDING,
            )

        log_audit(request, request.user, "ORDER_CANCELLED", "Order", order.order_number, {"reason": reason})
        return Response(OrderSerializer(order, context={"request": request}).data)

    @action(detail=True, methods=["get"], url_path="invoice")
    def invoice(self, request, pk=None):
        order = self.get_object()
        return Response(
            {
                "invoice_number": f"INV-{order.order_number}",
                "order_number": order.order_number,
                "issued_at": order.created_at,
                "seller_platform": {
                    "name": "NEXTRADE Enterprise Marketplace Pvt. Ltd.",
                    "tax_id": "29AAACN9999A1Z5",
                    "support_email": "billing@nextrade.com",
                },
                "customer": {
                    "name": order.customer.full_name,
                    "email": order.customer.email,
                },
                "shipping_address": order.shipping_address,
                "items": [
                    {
                        "product_name": i.product_name,
                        "sku": i.sku,
                        "variant": i.variant_info,
                        "vendor": i.vendor.business_name,
                        "unit_price": str(i.unit_price),
                        "quantity": i.quantity,
                        "line_total": str(i.line_total),
                    }
                    for i in order.items.select_related("vendor")
                ],
                "totals": {
                    "subtotal": str(order.subtotal),
                    "discount": str(order.discount_amount),
                    "shipping_fee": str(order.shipping_fee),
                    "tax_amount": str(order.tax_amount),
                    "grand_total": str(order.grand_total),
                },
                "payment_method": order.payment_method,
                "payment_status": order.payment_status,
            }
        )

    @action(detail=True, methods=["get"], url_path="tracking")
    def tracking(self, request, pk=None):
        order = self.get_object()
        shipments = []
        for vo in order.vendor_orders.select_related("vendor", "shipment"):
            ship = getattr(vo, "shipment", None)
            shipments.append(
                {
                    "vendor_order_number": vo.vendor_order_number,
                    "vendor_name": vo.vendor.business_name,
                    "status": vo.status,
                    "carrier": ship.carrier if ship else "NexTrade Express",
                    "tracking_number": ship.tracking_number if ship else "",
                    "shipment_status": ship.status if ship else "",
                    "estimated_delivery": ship.estimated_delivery if ship else None,
                    "tracking_events": ship.tracking_events if ship else [],
                }
            )
        return Response(
            {
                "order_number": order.order_number,
                "status": order.status,
                "created_at": order.created_at,
                "shipments": shipments,
            }
        )


class VendorOrderViewSet(viewsets.ReadOnlyModelViewSet):
    """Vendor-isolated sub-order management and shipment updates."""

    serializer_class = VendorOrderSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = VendorOrder.objects.select_related(
            "order", "order__customer", "vendor", "shipment"
        ).prefetch_related("items")
        if user.role == "ADMIN" or user.is_superuser:
            return qs
        if user.role == "VENDOR" and hasattr(user, "vendor_profile"):
            return qs.filter(vendor=user.vendor_profile)
        return qs.none()

    @action(detail=True, methods=["patch"], url_path="update-status")
    @transaction.atomic
    def update_status(self, request, pk=None):
        vo = self.get_object()
        new_status = request.data.get("status")
        valid_choices = {c[0] for c in OrderStatus.choices}
        if new_status not in valid_choices:
            return Response(
                {"detail": f"Invalid status. Valid options: {sorted(valid_choices)}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        vo.status = new_status
        vo.save(update_fields=["status", "updated_at"])

        ship = getattr(vo, "shipment", None)
        if ship:
            status_map = {
                OrderStatus.PACKED: Shipment.Status.PICKED_UP,
                OrderStatus.SHIPPED: Shipment.Status.IN_TRANSIT,
                OrderStatus.OUT_FOR_DELIVERY: Shipment.Status.OUT_FOR_DELIVERY,
                OrderStatus.DELIVERED: Shipment.Status.DELIVERED,
            }
            if request.data.get("carrier"):
                ship.carrier = request.data["carrier"]
            if request.data.get("tracking_number"):
                ship.tracking_number = request.data["tracking_number"]
            if new_status in status_map:
                ship.status = status_map[new_status]
            if new_status == OrderStatus.SHIPPED and not ship.shipped_at:
                ship.shipped_at = timezone.now()
            if new_status == OrderStatus.DELIVERED:
                ship.delivered_at = timezone.now()
            events = list(ship.tracking_events or [])
            events.append(
                {
                    "status": new_status,
                    "timestamp": timezone.now().isoformat(),
                    "description": request.data.get(
                        "note", f"Vendor updated status to {new_status}."
                    ),
                }
            )
            ship.tracking_events = events
            ship.save()

        # Sync master order status based on all vendor sub-orders
        master = vo.order
        sub_statuses = list(master.vendor_orders.values_list("status", flat=True))
        if all(s == OrderStatus.DELIVERED for s in sub_statuses):
            master.status = OrderStatus.DELIVERED
            if master.payment_method == Order.PaymentMethod.COD:
                master.payment_status = Order.PaymentStatus.PAID
                master.payments.update(status=Payment.Status.CAPTURED)
        elif any(s == OrderStatus.OUT_FOR_DELIVERY for s in sub_statuses):
            master.status = OrderStatus.OUT_FOR_DELIVERY
        elif any(s == OrderStatus.SHIPPED for s in sub_statuses):
            master.status = OrderStatus.SHIPPED
        elif any(s == OrderStatus.PACKED for s in sub_statuses):
            master.status = OrderStatus.PACKED
        elif any(s == OrderStatus.PROCESSING for s in sub_statuses):
            master.status = OrderStatus.PROCESSING
        elif all(s == OrderStatus.CONFIRMED for s in sub_statuses):
            master.status = OrderStatus.CONFIRMED
        master.save(update_fields=["status", "payment_status", "updated_at"])

        Notification.objects.create(
            user=master.customer,
            title=f"Order {master.order_number} Update",
            message=f"Shipment {vo.vendor_order_number} is now {new_status}.",
            category="SHIPPING",
            link=f"/orders/{master.order_number}",
        )
        return Response(VendorOrderSerializer(vo, context={"request": request}).data)


class ReturnRequestViewSet(viewsets.ModelViewSet):
    """Customer return requests and Admin approval/refund workflow."""

    serializer_class = ReturnRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = ReturnRequest.objects.select_related("order", "customer", "vendor_order")
        if user.role == "ADMIN" or user.is_superuser:
            return qs
        return qs.filter(customer=user)

    def perform_create(self, serializer):
        order = serializer.validated_data["order"]
        if order.customer != self.request.user:
            raise PermissionDenied("You can only request returns for your own orders.")
        if order.status != OrderStatus.DELIVERED:
            raise ValidationError("Only delivered orders are eligible for return.")
        ret = serializer.save(customer=self.request.user)
        log_audit(
            self.request,
            self.request.user,
            "RETURN_REQUESTED",
            "ReturnRequest",
            ret.id,
            {"order": order.order_number},
        )

    @action(detail=True, methods=["post"], url_path="process", permission_classes=[IsAdminRole])
    @transaction.atomic
    def process(self, request, pk=None):
        ret = self.get_object()
        new_status = request.data.get("status")
        admin_notes = request.data.get("admin_notes", "")
        if new_status not in {c[0] for c in ReturnRequest.ReturnStatus.choices}:
            return Response({"detail": "Invalid return status."}, status=400)
        ret.status = new_status
        ret.admin_notes = admin_notes
        ret.save(update_fields=["status", "admin_notes", "updated_at"])

        if new_status == ReturnRequest.ReturnStatus.COMPLETED:
            order = ret.order
            order.status = OrderStatus.RETURNED
            order.save(update_fields=["status", "updated_at"])
            payment = order.payments.filter(status=Payment.Status.CAPTURED).first()
            if payment:
                Refund.objects.create(
                    payment=payment,
                    order=order,
                    return_request=ret,
                    amount=payment.amount,
                    reason=f"Return completed: {ret.reason}",
                    status=Refund.Status.PROCESSED,
                    processed_by=request.user,
                )
                order.status = OrderStatus.REFUNDED
                order.payment_status = Order.PaymentStatus.REFUNDED
                order.save(update_fields=["status", "payment_status", "updated_at"])
        log_audit(request, request.user, f"RETURN_{new_status}", "ReturnRequest", ret.id)
        return Response(ReturnRequestSerializer(ret).data)
