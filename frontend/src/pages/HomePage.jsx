import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  Flame,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Truck,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import ProductCard from "../components/ui/ProductCard";
import { FALLBACK_PRODUCT_IMAGE } from "../utils/format";

function SectionHeader({ title, subtitle, linkTo, linkLabel = "View All", icon: Icon }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="flex items-center gap-2">
          {Icon && <Icon className="h-5 w-5 text-electric-600" />}
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-navy-950 dark:text-white">
            {title}
          </h2>
        </div>
        {subtitle && (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        )}
      </div>
      {linkTo && (
        <Link
          to={linkTo}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric-600 hover:text-electric-700"
        >
          {linkLabel} <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

export default function HomePage() {
  const [categories, setCategories] = useState([]);
  const [trending, setTrending] = useState([]);
  const [bestsellers, setBestsellers] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [flashSales, setFlashSales] = useState([]);
  const [topRated, setTopRated] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [countdown, setCountdown] = useState({ h: 11, m: 42, s: 18 });

  useEffect(() => {
    const t = setInterval(() => {
      setCountdown((prev) => {
        if (prev.s > 0) return { ...prev, s: prev.s - 1 };
        if (prev.m > 0) return { ...prev, m: prev.m - 1, s: 59 };
        if (prev.h > 0) return { h: prev.h - 1, m: 59, s: 59 };
        return { h: 23, m: 59, s: 59 };
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    api.get("/categories/?tree=true").then((r) => setCategories(r.data || [])).catch(() => {});
    api.get("/products/?is_trending=true&page_size=4").then((r) => setTrending(r.data.results || [])).catch(() => {});
    api.get("/products/?is_bestseller=true&page_size=4").then((r) => setBestsellers(r.data.results || [])).catch(() => {});
    api.get("/products/?ordering=-created_at&page_size=4").then((r) => setNewArrivals(r.data.results || [])).catch(() => {});
    api.get("/products/?is_flash_sale=true&page_size=4").then((r) => setFlashSales(r.data.results || [])).catch(() => {});
    api.get("/products/?ordering=-rating_avg&page_size=4").then((r) => setTopRated(r.data.results || [])).catch(() => {});
    api.get("/recommendations/personalized/?limit=4").then((r) => setRecommended(r.data || [])).catch(() => {});
    api.get("/recommendations/recently-viewed/").then((r) => setRecentlyViewed(r.data || [])).catch(() => {});
  }, []);

  return (
    <div>
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-indigo-950 text-white">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-electric-600/20 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-80 w-80 rounded-full bg-violetaccent-600/20 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-electric-500/30 bg-electric-500/10 px-3.5 py-1 text-xs font-semibold text-electric-400">
              <Sparkles className="h-3.5 w-3.5" /> Enterprise Multi-Vendor Marketplace
            </span>
            <h1 className="mt-5 font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Shop Smarter Across{" "}
              <span className="bg-gradient-to-r from-electric-400 to-violetaccent-400 bg-clip-text text-transparent">
                Verified Brands
              </span>
            </h1>
            <p className="mt-4 max-w-2xl text-base text-slate-300 sm:text-lg">
              Discover flagship electronics, contemporary fashion, and architectural home essentials fulfilled directly by vetted sellers with AI-powered discovery.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 rounded-xl bg-electric-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-electric-600/30 transition hover:bg-electric-500"
              >
                Explore Marketplace <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/vendor/register"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Become a Seller
              </Link>
            </div>
            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-6 text-xs sm:text-sm">
              <div className="flex items-center gap-2 text-slate-300">
                <ShieldCheck className="h-4 w-4 text-electric-400" /> Verified Sellers
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <Truck className="h-4 w-4 text-violetaccent-400" /> Split-Order Tracking
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <Award className="h-4 w-4 text-amber-400" /> Buyer Protection
              </div>
            </div>
          </motion.div>

          <div className="grid grid-cols-2 gap-4 lg:col-span-5">
            {(bestsellers.slice(0, 2).length > 0 ? bestsellers.slice(0, 2) : trending.slice(0, 2)).map((p) => (
              <Link
                key={p.id}
                to={`/products/${p.slug}`}
                className="group overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur-md transition hover:border-electric-400/50"
              >
                <img
                  src={p.primary_image || FALLBACK_PRODUCT_IMAGE}
                  alt={p.name}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                  }}
                  className="aspect-square w-full rounded-xl object-cover transition duration-300 group-hover:scale-105"
                />
                <p className="mt-2.5 truncate text-xs font-semibold text-white">{p.name}</p>
                <p className="text-xs font-bold text-electric-400">₹{Number(p.effective_price).toLocaleString("en-IN")}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-14 px-4 py-12 sm:px-6">
        {/* Featured Categories */}
        <section>
          <SectionHeader
            title="Shop by Category"
            subtitle="Curated collections across verified enterprise departments"
            linkTo="/products"
          />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className="group overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm transition hover:-translate-y-1 hover:border-electric-500 dark:border-slate-800 dark:bg-navy-900"
              >
                <div className="aspect-square overflow-hidden rounded-xl bg-slate-100 dark:bg-navy-800">
                  <img
                    src={cat.image_url || FALLBACK_PRODUCT_IMAGE}
                    alt={cat.name}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                    }}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-110"
                  />
                </div>
                <p className="mt-2.5 text-sm font-bold text-navy-900 dark:text-white">{cat.name}</p>
                <p className="text-xs text-slate-400">{cat.product_count} items</p>
              </Link>
            ))}
          </div>
        </section>

        {/* Flash Sales */}
        {flashSales.length > 0 && (
          <section className="rounded-3xl border border-violetaccent-500/20 bg-gradient-to-r from-navy-950 via-navy-900 to-violetaccent-950/80 p-6 sm:p-8 text-white">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violetaccent-600">
                  <Zap className="h-5 w-5 text-white" />
                </span>
                <div>
                  <h2 className="font-display text-2xl font-extrabold">Flash Sales</h2>
                  <p className="text-xs text-slate-300">Limited-time verified seller markdowns</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm font-bold">
                <span className="text-slate-300 text-xs uppercase">Ends in</span>
                {[countdown.h, countdown.m, countdown.s].map((val, idx) => (
                  <span key={idx} className="rounded-lg bg-white/10 px-2.5 py-1 font-mono">
                    {String(val).padStart(2, "0")}
                  </span>
                ))}
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {flashSales.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Personalized Recommendations */}
        {recommended.length > 0 && (
          <section>
            <SectionHeader
              title="Recommended For You"
              subtitle="Personalized by NEXTRADE's behavioral affinity engine"
              linkTo="/products"
              icon={Sparkles}
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {recommended.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Trending Products */}
        {trending.length > 0 && (
          <section>
            <SectionHeader
              title="Trending Now"
              subtitle="Most-viewed products across the marketplace today"
              linkTo="/products?is_trending=true"
              icon={Flame}
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {trending.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Best Sellers */}
        {bestsellers.length > 0 && (
          <section>
            <SectionHeader
              title="Best Sellers"
              subtitle="Top-performing products backed by verified customer orders"
              linkTo="/products?is_bestseller=true"
              icon={TrendingUp}
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {bestsellers.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* New Arrivals */}
        {newArrivals.length > 0 && (
          <section>
            <SectionHeader
              title="New Arrivals"
              subtitle="Freshly onboarded inventory from approved sellers"
              linkTo="/products?ordering=-created_at"
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {newArrivals.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Top Rated */}
        {topRated.length > 0 && (
          <section>
            <SectionHeader
              title="Top-Rated Picks"
              subtitle="Highest customer satisfaction across all categories"
              linkTo="/products?ordering=-rating_avg"
              icon={Award}
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {topRated.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Recently Viewed */}
        {recentlyViewed.length > 0 && (
          <section>
            <SectionHeader
              title="Recently Viewed"
              subtitle="Pick up right where you left off"
              linkTo="/products"
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {recentlyViewed.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
