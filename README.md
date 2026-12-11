# NEXTRADE — Enterprise Multi-Vendor E-Commerce Platform

NEXTRADE is a full-stack enterprise multi-vendor e-commerce marketplace built with **Django 5.1 + Django REST Framework**, **MySQL 8.0**, and **React 18 + Vite + Tailwind CSS**.

---

## Key Features

### 1. Customer Storefront (21 Complete Pages)
- **Homepage**: Announcement bar, category mega-menu, live search autocomplete, hero banner, featured categories, flash sales with live countdown, trending products, best sellers, new arrivals, AI personalized recommendations, top-rated picks, recently viewed, newsletter, and enterprise footer.
- **Catalog & Discovery**: Faceted filtering (category, brand, price range, minimum rating, stock availability), sorting, pagination, and side-by-side product comparison (up to 4 products).
- **Product Details**: Multi-image gallery, color/size/material variants, stock badges, technical specs, verified buyer reviews, AI sentiment breakdown, frequently bought together, and similar products.
- **Cart & Wishlist**: Persistent database-backed cart and wishlist, one-click move-to-cart, real-time stock checks, promo coupon application, and backend-computed tax, shipping, and grand total.
- **Checkout & Order Tracking**: Saved address book + inline address creation, multi-vendor order splitting (`Order` -> per-vendor `VendorOrder` + `Shipment`), Cash on Delivery & Razorpay payment abstraction, printable invoice view, order cancellation with atomic stock restoration, and return/refund requests.
- **Info & Legal Pages**: About Us, Contact Us, FAQ, Privacy Policy, and Terms & Conditions.

### 2. Multi-Vendor Seller Portal
- Seller onboarding application with verification documents and Admin approval workflow.
- Strictly isolated vendor dashboard with Recharts monthly revenue analytics, KPI cards, product CRUD, inventory management, AI description generator, sub-order & shipment tracking updates, and commission payout reports.

### 3. Enterprise Admin Dashboard
- Platform-wide KPIs (revenue, orders, customers, vendors, pending approvals, commissions).
- Interactive Recharts revenue trend & order status breakdown charts.
- Vendor approval/rejection/suspension queue, coupon creation, user management, commission settlement, and immutable `AuditLog` viewer.

### 4. Progressive AI Features (Zero Paid API Required)
- Personalized recommendations, similar products, frequently bought together, smart tokenized search, floating AI Shopping Concierge, product description generator, and hybrid review sentiment analysis (with optional OpenAI hook).

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite, JavaScript, Tailwind CSS, React Router DOM, Redux Toolkit, Axios, Framer Motion, Recharts, Lucide React |
| **Backend** | Python 3.12, Django 5.1, Django REST Framework, Simple JWT, Django CORS Headers, Django Filter, drf-spectacular (Swagger/OpenAPI) |
| **Database** | MySQL 8.0 (`nextrade_enterprise` schema, 29 normalized models across 14 Django apps) |
| **Payments** | Cash on Delivery (COD) + Razorpay test-mode abstraction with HMAC-SHA256 verification |

---

## Project Structure

```
NEXTRADE/
|-- backend/
|   |-- config/             # Django settings, URLs, WSGI/ASGI
|   |-- apps/               # 14 domain apps (accounts, vendors, catalog, inventory, cart, wishlist, orders, payments, shipping, reviews, coupons, recommendations, notifications, analytics)
|   |-- media/
|   |-- tests/
|   |-- requirements.txt
|   |-- manage.py
|   |-- .env.example
|-- frontend/
|   |-- src/
|   |   |-- api/
|   |   |-- components/
|   |   |-- layouts/
|   |   |-- pages/
|   |   |-- routes/
|   |   |-- store/
|   |   |-- styles/
|   |   |-- utils/
|   |-- package.json
|-- docs/
|-- README.md
|-- DEVELOPMENT_PROGRESS.md
|-- IMPLEMENTATION_PLAN.md
|-- .gitignore
```

---

## Local Setup & Run Instructions

### 1. Backend (Django + MySQL 8.0)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# Edit .env with your local MySQL DB_USER and DB_PASSWORD (never commit .env)
```

Create the MySQL database (`nextrade_enterprise`, matching `.env.example`) if it does not exist, run migrations, and seed sample data:
```powershell
python manage.py migrate
python manage.py seed_nextrade
python manage.py runserver 8000
```

API documentation (Swagger UI): `http://127.0.0.1:8000/api/docs/`

### 2. Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```

Frontend runs on `http://localhost:5173` and proxies `/api` requests to `http://127.0.0.1:8000`.

### 3. Running Tests
```powershell
# Backend tests
cd backend
.\.venv\Scripts\python.exe manage.py test tests.test_nextrade -v 2

# Frontend tests & build
cd frontend
npm test
npm run build
```
