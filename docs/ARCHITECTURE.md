# NEXTRADE Enterprise Architecture

## 1. System Topology
- **Frontend**: React 18 + Vite + Tailwind CSS + Redux Toolkit + Framer Motion + Recharts + Lucide React (`frontend/`)
- **Backend**: Python 3.12 + Django 5.1 + Django REST Framework + Simple JWT + drf-spectacular (`backend/`)
- **Database**: MySQL 8.0 (`nextrade` schema, `utf8mb4`)

## 2. Backend Domain Apps (`backend/apps/`)
1. `accounts`: Custom email-authenticated `User` (`CUSTOMER`, `VENDOR`, `ADMIN`), `CustomerProfile`, `Address`, JWT lifecycle, password reset.
2. `vendors`: `VendorProfile` (onboarding + admin approval state machine), `VendorCommission`, isolated seller analytics.
3. `catalog`: Hierarchical `Category`, `Brand`, `Product`, `ProductImage`, `ProductVariant`, filtering, sorting, comparison.
4. `inventory`: `Inventory` with row-level `select_for_update()` locking and low-stock thresholds.
5. `cart`: Persistent `Cart`, `CartItem`, backend price/discount/shipping/tax calculator.
6. `wishlist`: Persistent `Wishlist`, `WishlistItem`, atomic move-to-cart.
7. `orders`: Transactional `Order`, per-vendor `VendorOrder` splitting, `OrderItem` snapshots, `ReturnRequest`, invoice & tracking.
8. `payments`: Payment gateway abstraction (`COD`, `Razorpay` test mode with HMAC-SHA256 verification & webhook handler), `Refund`.
9. `shipping`: `Shipment` per `VendorOrder` with JSON tracking timeline.
10. `reviews`: Verified purchase badge, local hybrid sentiment scorer (`POSITIVE`, `NEUTRAL`, `NEGATIVE`).
11. `coupons`: `Coupon` & `CouponUsage` with per-user & global redemption caps.
12. `recommendations`: `ProductView`, `SearchHistory`, personalized affinity, similar items, frequently bought together, smart search, AI shopping assistant, description generator.
13. `notifications`: User event feed for orders, vendor approvals, and shipping updates.
14. `analytics`: Admin KPIs, revenue trends, top vendors, best sellers, and immutable `AuditLog`.

## 3. Security Controls
- Salted PBKDF2 password hashing & Django password strength validators.
- Short-lived JWT access tokens + rotating/blacklisted refresh tokens.
- Role-based permissions (`IsAdminRole`, `IsApprovedVendor`, `IsOwnerOrAdmin`).
- Server-side price, coupon, tax, shipping, and stock calculations inside atomic DB transactions.
- Pillow-verified image uploads (5 MB cap, format allowlist).
- DRF scoped rate limiting (`anon`, `user`, `auth`).
