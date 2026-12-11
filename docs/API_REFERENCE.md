# NEXTRADE REST API v1 Reference

Interactive Swagger UI is served at `/api/docs/` and OpenAPI schema at `/api/schema/`.

## Endpoint Groups
- `POST /api/v1/auth/register/` — Register Customer or Vendor
- `POST /api/v1/auth/login/` — Obtain JWT access & refresh tokens
- `POST /api/v1/auth/refresh/` — Rotate refresh token
- `POST /api/v1/auth/logout/` — Blacklist refresh token
- `POST /api/v1/auth/forgot-password/` & `POST /api/v1/auth/reset-password/`
- `GET, PATCH, DELETE /api/v1/users/me/` — Profile & avatar upload
- `CRUD /api/v1/users/addresses/` — Address book & `set-default`
- `GET /api/v1/vendors/`, `POST /api/v1/vendors/register/`, `GET /api/v1/vendors/dashboard/`, `POST /api/v1/vendors/{id}/approve/`
- `GET /api/v1/categories/`, `GET /api/v1/brands/`
- `CRUD /api/v1/products/`, `GET /api/v1/products/autocomplete/`, `GET /api/v1/products/compare/`
- `GET, POST, PATCH, DELETE /api/v1/cart/items/`, `POST /api/v1/cart/apply-coupon/`
- `GET, POST, DELETE /api/v1/wishlist/items/`, `POST /api/v1/wishlist/items/{id}/move-to-cart/`
- `POST /api/v1/orders/checkout/` — Multi-vendor transactional checkout
- `GET /api/v1/orders/`, `POST /api/v1/orders/{number}/cancel/`, `GET /api/v1/orders/{number}/invoice/`, `GET /api/v1/orders/{number}/tracking/`
- `GET /api/v1/orders/vendor-orders/`, `PATCH /api/v1/orders/vendor-orders/{id}/update-status/`
- `GET /api/v1/payments/methods/`, `POST /api/v1/payments/verify/`, `POST /api/v1/payments/webhook/razorpay/`
- `CRUD /api/v1/coupons/`, `POST /api/v1/coupons/validate/`
- `CRUD /api/v1/reviews/`
- `GET /api/v1/recommendations/personalized/`, `similar/{id}/`, `frequently-bought-together/{id}/`, `smart-search/`, `sentiment/{id}/`, `recently-viewed/`, `POST /api/v1/recommendations/assistant/`, `POST /api/v1/recommendations/generate-description/`
- `GET /api/v1/analytics/overview/`, `customers/`, `commissions/`, `audit-logs/` (Admin only)
