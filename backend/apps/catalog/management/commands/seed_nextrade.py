from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Address, CustomerProfile
from apps.cart.models import Cart
from apps.catalog.models import Brand, Category, Product, ProductImage, ProductVariant
from apps.coupons.models import Coupon
from apps.inventory.models import Inventory
from apps.reviews.models import Review
from apps.reviews.services import analyze_review_sentiment
from apps.vendors.models import VendorProfile
from apps.wishlist.models import Wishlist

User = get_user_model()


class Command(BaseCommand):
    help = "Seed NEXTRADE marketplace with realistic multi-vendor catalog, users, coupons, and reviews."

    @transaction.atomic
    def handle(self, *args, **options):
        self.stdout.write("Seeding NEXTRADE enterprise marketplace data...")

        # 1. Users: Admin, Customer, Vendors
        admin_user, created = User.objects.get_or_create(
            email="admin@nextrade.com",
            defaults={
                "username": "nextrade_admin",
                "first_name": "Siddharth",
                "last_name": "Admin",
                "role": User.Role.ADMIN,
                "is_staff": True,
                "is_superuser": True,
                "is_verified": True,
            },
        )
        if created:
            admin_user.set_password("Admin@12345")
            admin_user.save()
        CustomerProfile.objects.get_or_create(user=admin_user)

        customer, created = User.objects.get_or_create(
            email="customer@nextrade.com",
            defaults={
                "username": "alex_shopper",
                "first_name": "Alex",
                "last_name": "Mercer",
                "phone": "+91 9876543210",
                "role": User.Role.CUSTOMER,
                "is_verified": True,
            },
        )
        if created:
            customer.set_password("Customer@12345")
            customer.save()
        CustomerProfile.objects.get_or_create(user=customer)
        Cart.objects.get_or_create(user=customer)
        Wishlist.objects.get_or_create(user=customer)
        Address.objects.get_or_create(
            user=customer,
            label="Home",
            defaults={
                "full_name": "Alex Mercer",
                "phone": "+91 9876543210",
                "address_line1": "420 Skyline Residency, Indiranagar",
                "city": "Bengaluru",
                "state": "Karnataka",
                "postal_code": "560038",
                "country": "India",
                "is_default": True,
            },
        )

        vendor_specs = [
            {
                "email": "apex@nextrade.com",
                "username": "apex_tech",
                "business_name": "Apex Tech Supply",
                "city": "Bengaluru",
                "state": "Karnataka",
                "desc": "Authorized enterprise reseller for flagship consumer electronics, audio gear, and workstations.",
                "status": VendorProfile.ApprovalStatus.APPROVED,
                "rating": Decimal("4.85"),
            },
            {
                "email": "lumiere@nextrade.com",
                "username": "lumiere_fashion",
                "business_name": "Lumiere Atelier",
                "city": "Mumbai",
                "state": "Maharashtra",
                "desc": "Contemporary streetwear, luxury outerwear, and precision athletic footwear.",
                "status": VendorProfile.ApprovalStatus.APPROVED,
                "rating": Decimal("4.72"),
            },
            {
                "email": "aura@nextrade.com",
                "username": "aura_living",
                "business_name": "Aura Home & Living",
                "city": "New Delhi",
                "state": "Delhi",
                "desc": "Scandinavian-inspired smart home appliances, lighting, and ergonomic furniture.",
                "status": VendorProfile.ApprovalStatus.APPROVED,
                "rating": Decimal("4.78"),
            },
            {
                "email": "nova@nextrade.com",
                "username": "nova_crafts",
                "business_name": "Nova Artisan Studio",
                "city": "Jaipur",
                "state": "Rajasthan",
                "desc": "Handcrafted leather accessories and minimalist desk essentials (Pending Approval).",
                "status": VendorProfile.ApprovalStatus.PENDING,
                "rating": Decimal("0.00"),
            },
        ]

        vendors = {}
        for vs in vendor_specs:
            u, created = User.objects.get_or_create(
                email=vs["email"],
                defaults={
                    "username": vs["username"],
                    "first_name": vs["business_name"].split()[0],
                    "last_name": "Seller",
                    "role": User.Role.VENDOR,
                    "is_verified": True,
                },
            )
            if created:
                u.set_password("Vendor@12345")
                u.save()
            CustomerProfile.objects.get_or_create(user=u)
            vp, _ = VendorProfile.objects.get_or_create(
                user=u,
                defaults={
                    "business_name": vs["business_name"],
                    "business_email": vs["email"],
                    "business_phone": "+91 9000011122",
                    "business_address": f"100 Commerce Park, {vs['city']}",
                    "city": vs["city"],
                    "state": vs["state"],
                    "business_description": vs["desc"],
                    "approval_status": vs["status"],
                    "rating": vs["rating"],
                    "approved_at": timezone.now()
                    if vs["status"] == VendorProfile.ApprovalStatus.APPROVED
                    else None,
                },
            )
            vendors[vs["username"]] = vp

        # 2. Categories & Subcategories
        cat_data = [
            ("Electronics", "electronics", True, "https://images.unsplash.com/photo-1518770660439-4636190af475?w=600", ["Audio & Headphones", "Laptops & Tablets", "Smartwatches"]),
            ("Fashion", "fashion", True, "https://images.unsplash.com/photo-1445205170230-053b83016050?w=600", ["Footwear", "Outerwear", "Accessories"]),
            ("Home & Living", "home-living", True, "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=600", ["Smart Appliances", "Ergonomic Desks"]),
            ("Gaming", "gaming", True, "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=600", ["Peripherals", "Consoles"]),
            ("Sports & Fitness", "sports-fitness", True, "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=600", ["Running Gear", "Training Equipment"]),
            ("Beauty & Care", "beauty-care", False, "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600", ["Skincare"]),
        ]
        cats = {}
        subcats = {}
        for idx, (cname, cslug, feat, img_url, subs) in enumerate(cat_data):
            c, _ = Category.objects.get_or_create(
                slug=cslug,
                defaults={
                    "name": cname,
                    "is_featured": feat,
                    "image_url": img_url,
                    "display_order": idx + 1,
                },
            )
            cats[cslug] = c
            for sname in subs:
                sslug = f"{cslug}-{sname.lower().replace(' & ', '-').replace(' ', '-')}"
                sc, _ = Category.objects.get_or_create(
                    slug=sslug,
                    defaults={"name": sname, "parent": c, "image_url": img_url},
                )
                subcats[sname] = sc

        # 3. Brands
        brand_names = ["Sony", "Apple", "Nike", "Dyson", "Logitech", "Bose", "Samsung", "Keychron"]
        brands = {}
        for bname in brand_names:
            b, _ = Brand.objects.get_or_create(
                name=bname,
                defaults={"is_featured": True, "description": f"Official {bname} products on NEXTRADE."},
            )
            brands[bname] = b

        # 4. Products (12 curated flagship multi-vendor products)
        products_data = [
            {
                "vendor": "apex_tech",
                "category": "electronics",
                "subcategory": "Audio & Headphones",
                "brand": "Sony",
                "name": "Sony WH-1000XM5 Wireless Noise-Canceling Headphones",
                "sku": "NT-SONY-XM5",
                "price": Decimal("34990.00"),
                "discount_price": Decimal("27990.00"),
                "short_description": "Industry-leading 8-microphone ANC with 30-hour battery life and multipoint Bluetooth.",
                "description": "Engineered with two processors controlling eight microphones, the WH-1000XM5 delivers unprecedented noise cancellation, crystal-clear hands-free calling, and ultra-comfortable soft fit leather.",
                "specs": {"Driver": "30mm Carbon Fiber", "Battery": "30 Hours (ANC On)", "Bluetooth": "5.2 Multipoint", "Charging": "USB-C PD Quick Charge"},
                "weight": Decimal("0.25"),
                "dimensions": "22 x 18 x 8 cm",
                "warranty": "1 Year Official Sony Warranty",
                "is_featured": True,
                "is_trending": True,
                "is_bestseller": True,
                "is_flash_sale": True,
                "stock": 42,
                "images": [
                    "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800",
                    "https://images.unsplash.com/photo-1583394838336-acd977736f90?w=800",
                ],
                "variants": [
                    {"color": "Midnight Black", "color_hex": "#111827", "size": "One Size", "stock": 25},
                    {"color": "Platinum Silver", "color_hex": "#D1D5DB", "size": "One Size", "stock": 17},
                ],
            },
            {
                "vendor": "apex_tech",
                "category": "electronics",
                "subcategory": "Laptops & Tablets",
                "brand": "Apple",
                "name": "Apple MacBook Air 13-inch M3 (16GB / 512GB SSD)",
                "sku": "NT-APL-MBA13M3",
                "price": Decimal("134900.00"),
                "discount_price": Decimal("122900.00"),
                "short_description": "Blazing M3 silicon, Liquid Retina display, fanless silent design, and 18-hour battery.",
                "description": "Supercharged by the next-generation M3 chip, MacBook Air combines incredible speed and power efficiency in an ultra-thin aluminum enclosure with MagSafe 3 and dual Thunderbolt ports.",
                "specs": {"Chip": "Apple M3 8-Core CPU / 10-Core GPU", "Memory": "16GB Unified", "Storage": "512GB NVMe SSD", "Display": "13.6-inch Liquid Retina"},
                "weight": Decimal("1.24"),
                "dimensions": "30.4 x 21.5 x 1.13 cm",
                "warranty": "1 Year AppleCare Limited Warranty",
                "is_featured": True,
                "is_trending": True,
                "is_bestseller": True,
                "is_flash_sale": False,
                "stock": 18,
                "images": [
                    "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800",
                    "https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?w=800",
                ],
                "variants": [
                    {"color": "Midnight Navy", "color_hex": "#0F172A", "size": "16GB/512GB", "stock": 10},
                    {"color": "Space Gray", "color_hex": "#4B5563", "size": "16GB/512GB", "stock": 8},
                ],
            },
            {
                "vendor": "apex_tech",
                "category": "electronics",
                "subcategory": "Smartwatches",
                "brand": "Samsung",
                "name": "Samsung Galaxy Watch Ultra Titanium LTE",
                "sku": "NT-SAM-GWU",
                "price": Decimal("59999.00"),
                "discount_price": Decimal("52999.00"),
                "short_description": "Aerospace-grade titanium 47mm smartwatch with dual-frequency GPS and 100-hour battery.",
                "description": "Built for extreme endurance with sapphire crystal glass, 10ATM water resistance, BioActive health sensor, and AI-powered energy scoring.",
                "specs": {"Case": "47mm Grade 4 Titanium", "Water Resistance": "10ATM + IP68", "GPS": "Dual-Frequency L1+L5", "Display": "3000 nits Super AMOLED"},
                "weight": Decimal("0.06"),
                "dimensions": "4.7 x 4.7 x 1.2 cm",
                "warranty": "1 Year Samsung India Warranty",
                "is_featured": True,
                "is_trending": False,
                "is_bestseller": True,
                "is_flash_sale": True,
                "stock": 24,
                "images": [
                    "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800",
                    "https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=800",
                ],
                "variants": [
                    {"color": "Titanium Gray", "color_hex": "#374151", "size": "47mm", "stock": 14},
                    {"color": "Titanium Silver", "color_hex": "#9CA3AF", "size": "47mm", "stock": 10},
                ],
            },
            {
                "vendor": "apex_tech",
                "category": "gaming",
                "subcategory": "Peripherals",
                "brand": "Keychron",
                "name": "Keychron Q1 Pro QMK/VIA Wireless Mechanical Keyboard",
                "sku": "NT-KEY-Q1PRO",
                "price": Decimal("18999.00"),
                "discount_price": Decimal("15999.00"),
                "short_description": "Full CNC aluminum gasket-mount 75% mechanical keyboard with hot-swappable switches.",
                "description": "Crafted from 6063 CNC machined aluminum with double-gasket design, PBT keycaps, Bluetooth 5.1 multi-device pairing, and full QMK/VIA programmability.",
                "specs": {"Layout": "75% (84 Keys)", "Body": "CNC Aluminum", "Connectivity": "Bluetooth 5.1 / USB-C", "Hot-Swap": "Yes (3-pin & 5-pin)"},
                "weight": Decimal("1.73"),
                "dimensions": "32.7 x 14.5 x 3.5 cm",
                "warranty": "1 Year Manufacturer Warranty",
                "is_featured": False,
                "is_trending": True,
                "is_bestseller": False,
                "is_flash_sale": False,
                "stock": 30,
                "images": [
                    "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800",
                ],
                "variants": [
                    {"color": "Carbon Black", "color_hex": "#18181B", "size": "Banana Switch", "stock": 18},
                    {"color": "Shell White", "color_hex": "#F3F4F6", "size": "Red Switch", "stock": 12},
                ],
            },
            {
                "vendor": "apex_tech",
                "category": "gaming",
                "subcategory": "Peripherals",
                "brand": "Logitech",
                "name": "Logitech G Pro X Superlight 2 Wireless Gaming Mouse",
                "sku": "NT-LOG-GPX2",
                "price": Decimal("15495.00"),
                "discount_price": Decimal("12995.00"),
                "short_description": "60g ultra-lightweight esports mouse with HERO 2 32K sensor and LIGHTFORCE switches.",
                "description": "Co-engineered with world-leading esports pros featuring hybrid optical-mechanical switches, 4000Hz polling support, and 95-hour battery life.",
                "specs": {"Weight": "60g", "Sensor": "HERO 2 (32,000 DPI)", "Battery": "95 Hours", "Connectivity": "LIGHTSPEED Wireless"},
                "weight": Decimal("0.06"),
                "dimensions": "12.5 x 6.3 x 4.0 cm",
                "warranty": "2 Years Logitech Warranty",
                "is_featured": True,
                "is_trending": True,
                "is_bestseller": True,
                "is_flash_sale": False,
                "stock": 35,
                "images": [
                    "https://images.unsplash.com/photo-1527814050087-3793815479db?w=800",
                ],
                "variants": [
                    {"color": "Matte Black", "color_hex": "#111827", "size": "Standard", "stock": 20},
                    {"color": "Pro White", "color_hex": "#F9FAFB", "size": "Standard", "stock": 15},
                ],
            },
            {
                "vendor": "lumiere_fashion",
                "category": "fashion",
                "subcategory": "Footwear",
                "brand": "Nike",
                "name": "Nike Pegasus 41 Air Zoom Road Running Sneakers",
                "sku": "NT-NIKE-PEG41",
                "price": Decimal("11895.00"),
                "discount_price": Decimal("9495.00"),
                "short_description": "Responsive ReactX foam midsole paired with dual Air Zoom units for energized miles.",
                "description": "Engineered breathable mesh upper with ReactX foam offering 13% more energy return and waffle-inspired rubber outsole traction.",
                "specs": {"Midsole": "ReactX Foam + Dual Air Zoom", "Drop": "10mm", "Upper": "Engineered Mesh", "Surface": "Road"},
                "weight": Decimal("0.58"),
                "dimensions": "33 x 22 x 12 cm",
                "warranty": "6 Months Brand Warranty",
                "is_featured": True,
                "is_trending": True,
                "is_bestseller": True,
                "is_flash_sale": True,
                "stock": 48,
                "images": [
                    "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800",
                    "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=800",
                ],
                "variants": [
                    {"color": "Crimson / White", "color_hex": "#DC2626", "size": "UK 8", "stock": 16},
                    {"color": "Electric Blue", "color_hex": "#2563EB", "size": "UK 9", "stock": 18},
                    {"color": "Obsidian Black", "color_hex": "#111827", "size": "UK 10", "stock": 14},
                ],
            },
            {
                "vendor": "lumiere_fashion",
                "category": "fashion",
                "subcategory": "Outerwear",
                "brand": "Nike",
                "name": "Lumiere Tech-Fleece Minimalist Bomber Jacket",
                "sku": "NT-LUM-BMB01",
                "price": Decimal("6999.00"),
                "discount_price": Decimal("5299.00"),
                "short_description": "Water-repellent structured technical twill bomber with concealed zip utility pocket.",
                "description": "Tailored urban silhouette crafted from heavyweight breathable cotton-nylon blend with ribbed cuffs and YKK two-way matte hardware.",
                "specs": {"Fabric": "65% Cotton / 35% Technical Nylon", "Fit": "Relaxed Tailored", "Care": "Machine Wash Cold"},
                "weight": Decimal("0.65"),
                "dimensions": "Folded 35 x 28 x 6 cm",
                "warranty": "30-Day Quality Guarantee",
                "is_featured": False,
                "is_trending": True,
                "is_bestseller": False,
                "is_flash_sale": False,
                "stock": 28,
                "images": [
                    "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800",
                ],
                "variants": [
                    {"color": "Midnight Navy", "color_hex": "#1E293B", "size": "M", "stock": 10},
                    {"color": "Midnight Navy", "color_hex": "#1E293B", "size": "L", "stock": 10},
                    {"color": "Charcoal", "color_hex": "#374151", "size": "XL", "stock": 8},
                ],
            },
            {
                "vendor": "lumiere_fashion",
                "category": "sports-fitness",
                "subcategory": "Running Gear",
                "brand": "Nike",
                "name": "AeroShield Polarized Performance Sunglasses",
                "sku": "NT-LUM-SUN02",
                "price": Decimal("4499.00"),
                "discount_price": Decimal("3299.00"),
                "short_description": "Featherweight TR90 frame with UV400 polarized polycarbonate lenses.",
                "description": "Designed for high-tempo outdoor runs and cycling with anti-slip nose pads and oleophobic lens coating.",
                "specs": {"Lens": "Polarized UV400", "Frame": "TR90 Grilamid", "Weight": "24g"},
                "weight": Decimal("0.08"),
                "dimensions": "16 x 7 x 5 cm",
                "warranty": "1 Year Frame Warranty",
                "is_featured": False,
                "is_trending": False,
                "is_bestseller": True,
                "is_flash_sale": False,
                "stock": 40,
                "images": [
                    "https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=800",
                ],
                "variants": [
                    {"color": "Matte Tortoise", "color_hex": "#78350F", "size": "Standard", "stock": 20},
                    {"color": "Jet Black", "color_hex": "#111827", "size": "Standard", "stock": 20},
                ],
            },
            {
                "vendor": "aura_living",
                "category": "home-living",
                "subcategory": "Smart Appliances",
                "brand": "Dyson",
                "name": "Dyson Purifier Cool Formaldehyde TP09",
                "sku": "NT-DYS-TP09",
                "price": Decimal("52900.00"),
                "discount_price": Decimal("44900.00"),
                "short_description": "HEPA H13 whole-room air purifier and bladeless tower fan with continuous VOC sensing.",
                "description": "Captures 99.95% of particles as small as 0.1 microns while catalytically destroying formaldehyde molecules and projecting purified airflow across the room.",
                "specs": {"Filtration": "HEPA H13 + Activated Carbon", "Airflow": "290 L/sec", "Smart App": "MyDyson Wi-Fi Control", "Noise": "61.5 dBA Max"},
                "weight": Decimal("4.85"),
                "dimensions": "105 x 22 x 22 cm",
                "warranty": "2 Years Dyson India Warranty",
                "is_featured": True,
                "is_trending": True,
                "is_bestseller": True,
                "is_flash_sale": True,
                "stock": 14,
                "images": [
                    "https://images.unsplash.com/photo-1558002038-1055907df827?w=800",
                ],
                "variants": [
                    {"color": "White / Gold", "color_hex": "#E5E7EB", "size": "Standard", "stock": 14},
                ],
            },
            {
                "vendor": "aura_living",
                "category": "home-living",
                "subcategory": "Ergonomic Desks",
                "brand": "Bose",
                "name": "Aura Nordic Dual-Motor Standing Desk (140x70 cm)",
                "sku": "NT-AURA-DESK140",
                "price": Decimal("32999.00"),
                "discount_price": Decimal("26999.00"),
                "short_description": "Whisper-quiet dual-motor height-adjustable workstation with 4 memory presets.",
                "description": "Engineered with cold-rolled steel legs supporting 120kg load, solid walnut-finish tabletop, integrated cable tray, and anti-collision gyro sensor.",
                "specs": {"Height Range": "65 - 128 cm", "Load Capacity": "120 kg", "Motors": "Dual Brushless", "Desktop": "140 x 70 cm Matte Walnut"},
                "weight": Decimal("34.00"),
                "dimensions": "140 x 70 x 75 cm",
                "warranty": "5 Years Frame Warranty",
                "is_featured": True,
                "is_trending": False,
                "is_bestseller": True,
                "is_flash_sale": False,
                "stock": 12,
                "images": [
                    "https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?w=800",
                ],
                "variants": [
                    {"color": "Walnut / Black", "color_hex": "#78350F", "size": "140x70 cm", "stock": 7},
                    {"color": "Oak / White", "color_hex": "#D6D3D1", "size": "140x70 cm", "stock": 5},
                ],
            },
            {
                "vendor": "aura_living",
                "category": "electronics",
                "subcategory": "Audio & Headphones",
                "brand": "Bose",
                "name": "Bose SoundLink Max Portable Bluetooth Speaker",
                "sku": "NT-BOSE-SLMAX",
                "price": Decimal("36900.00"),
                "discount_price": Decimal("31900.00"),
                "short_description": "Deep stereo bass in an IP67 waterproof anodized aluminum & silicone chassis.",
                "description": "Delivering massive portable stereo sound with 20-hour battery life, USB-C device charging out, and Snapdragon Sound aptX Adaptive support.",
                "specs": {"Battery": "20 Hours", "Waterproof": "IP67 Dust & Water", "Inputs": "Bluetooth 5.3 / 3.5mm AUX"},
                "weight": Decimal("2.13"),
                "dimensions": "26.5 x 12 x 10.5 cm",
                "warranty": "1 Year Bose Warranty",
                "is_featured": False,
                "is_trending": True,
                "is_bestseller": False,
                "is_flash_sale": False,
                "stock": 20,
                "images": [
                    "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=800",
                ],
                "variants": [
                    {"color": "Carbon Black", "color_hex": "#18181B", "size": "Standard", "stock": 12},
                    {"color": "Blue Dusk", "color_hex": "#3B82F6", "size": "Standard", "stock": 8},
                ],
            },
            {
                "vendor": "aura_living",
                "category": "home-living",
                "subcategory": "Smart Appliances",
                "brand": "Dyson",
                "name": "Nordic Minimalist Matte Ceramic Pour-Over Kettle",
                "sku": "NT-AURA-KTL01",
                "price": Decimal("4999.00"),
                "discount_price": Decimal("3899.00"),
                "short_description": "Precision gooseneck electric kettle with PID temperature control (40°C - 100°C).",
                "description": "Designed for specialty coffee & tea enthusiasts featuring OLED base readout, 60-minute hold mode, and surgical-grade 304 stainless interior.",
                "specs": {"Capacity": "900 ml", "Power": "1200W Fast Boil", "Material": "304 Stainless + Walnut Handle"},
                "weight": Decimal("1.15"),
                "dimensions": "28 x 15 x 20 cm",
                "warranty": "1 Year Replacement Warranty",
                "is_featured": False,
                "is_trending": False,
                "is_bestseller": True,
                "is_flash_sale": False,
                "stock": 32,
                "images": [
                    "https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?w=800",
                ],
                "variants": [
                    {"color": "Matte Black", "color_hex": "#111827", "size": "900ml", "stock": 20},
                    {"color": "Warm Stone", "color_hex": "#E7E5E4", "size": "900ml", "stock": 12},
                ],
            },
        ]

        created_products = []
        for pd in products_data:
            prod, was_created = Product.objects.get_or_create(
                sku=pd["sku"],
                defaults={
                    "vendor": vendors[pd["vendor"]],
                    "category": cats[pd["category"]],
                    "subcategory": subcats.get(pd["subcategory"]),
                    "brand": brands.get(pd["brand"]),
                    "name": pd["name"],
                    "short_description": pd["short_description"],
                    "description": pd["description"],
                    "price": pd["price"],
                    "discount_price": pd["discount_price"],
                    "specifications": pd["specs"],
                    "weight": pd["weight"],
                    "dimensions": pd["dimensions"],
                    "warranty": pd["warranty"],
                    "is_featured": pd["is_featured"],
                    "is_trending": pd["is_trending"],
                    "is_bestseller": pd["is_bestseller"],
                    "is_flash_sale": pd["is_flash_sale"],
                    "flash_sale_ends_at": timezone.now() + timedelta(days=3)
                    if pd["is_flash_sale"]
                    else None,
                    "rating_avg": Decimal("4.75"),
                    "review_count": 1,
                    "sold_count": 25 if pd["is_bestseller"] else 8,
                },
            )
            if was_created:
                Inventory.objects.create(
                    product=prod,
                    quantity=pd["stock"],
                    low_stock_threshold=5,
                    warehouse_location="BLR-FC-01",
                )
                for idx, img_url in enumerate(pd["images"]):
                    ProductImage.objects.create(
                        product=prod,
                        image_url=img_url,
                        alt_text=prod.name,
                        is_primary=(idx == 0),
                        sort_order=idx,
                    )
                for idx, v in enumerate(pd["variants"]):
                    ProductVariant.objects.create(
                        product=prod,
                        sku=f"{prod.sku}-V{idx + 1}",
                        color=v.get("color", ""),
                        color_hex=v.get("color_hex", ""),
                        size=v.get("size", ""),
                        stock=v.get("stock", 10),
                    )
                comment = f"Excellent quality and fast delivery for {prod.name}. Truly worth every rupee!"
                sent, score = analyze_review_sentiment(comment, 5)
                Review.objects.create(
                    product=prod,
                    user=customer,
                    rating=5,
                    title="Outstanding build and performance",
                    comment=comment,
                    sentiment=sent,
                    sentiment_score=score,
                    is_verified_purchase=True,
                )
            created_products.append(prod)

        # 5. Coupons
        now = timezone.now()
        Coupon.objects.get_or_create(
            code="WELCOME15",
            defaults={
                "description": "15% off on orders above 1,000 (up to 2,500)",
                "discount_type": Coupon.DiscountType.PERCENTAGE,
                "discount_value": Decimal("15.00"),
                "min_order_amount": Decimal("1000.00"),
                "max_discount_amount": Decimal("2500.00"),
                "usage_limit": 500,
                "per_user_limit": 3,
                "valid_from": now - timedelta(days=1),
                "valid_until": now + timedelta(days=90),
            },
        )
        Coupon.objects.get_or_create(
            code="NEXTRADE500",
            defaults={
                "description": "Flat 500 off on orders above 3,000",
                "discount_type": Coupon.DiscountType.FIXED,
                "discount_value": Decimal("500.00"),
                "min_order_amount": Decimal("3000.00"),
                "usage_limit": 300,
                "per_user_limit": 2,
                "valid_from": now - timedelta(days=1),
                "valid_until": now + timedelta(days=60),
            },
        )

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded NEXTRADE successfully ({len(created_products)} products, 4 vendors, 6 categories, 2 coupons)."
            )
        )
