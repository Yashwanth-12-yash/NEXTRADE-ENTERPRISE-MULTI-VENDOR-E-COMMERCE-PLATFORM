import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../api/client";
import ProductCard from "../components/ui/ProductCard";

export default function ProductListPage({ fixedCategory = null, fixedBrand = null, pageTitle = "Marketplace Catalog" }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [count, setCount] = useState(0);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    category: fixedCategory || searchParams.get("category") || "",
    brand: fixedBrand || searchParams.get("brand") || "",
    min_price: searchParams.get("min_price") || "",
    max_price: searchParams.get("max_price") || "",
    min_rating: searchParams.get("min_rating") || "",
    in_stock: searchParams.get("in_stock") === "true",
    ordering: searchParams.get("ordering") || "-created_at",
    page: Number(searchParams.get("page") || 1),
  });

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      category: fixedCategory || searchParams.get("category") || "",
      brand: fixedBrand || searchParams.get("brand") || "",
    }));
  }, [fixedCategory, fixedBrand]);

  useEffect(() => {
    api.get("/categories/?tree=true").then((r) => setCategories(r.data || [])).catch(() => {});
    api.get("/brands/").then((r) => setBrands(r.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filters.category) params.set("category", filters.category);
    if (filters.brand) params.set("brand", filters.brand);
    if (filters.min_price) params.set("min_price", filters.min_price);
    if (filters.max_price) params.set("max_price", filters.max_price);
    if (filters.min_rating) params.set("min_rating", filters.min_rating);
    if (filters.in_stock) params.set("in_stock", "true");
    if (filters.ordering) params.set("ordering", filters.ordering);
    params.set("page", String(filters.page));

    api
      .get(`/products/?${params.toString()}`)
      .then((res) => {
        setProducts(res.data.results || []);
        setCount(res.data.count || 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [filters]);

  const updateFilter = (key, val) => {
    setFilters((prev) => ({ ...prev, [key]: val, page: key === "page" ? val : 1 }));
    if (!fixedCategory && !fixedBrand) {
      const next = new URLSearchParams(searchParams);
      if (val) next.set(key, String(val));
      else next.delete(key);
      setSearchParams(next, { replace: true });
    }
  };

  const totalPages = Math.max(1, Math.ceil(count / 12));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-navy-950 dark:text-white">
            {pageTitle}
          </h1>
          <p className="text-sm text-slate-500">{count} verified product(s) found</p>
        </div>

        <select
          value={filters.ordering}
          onChange={(e) => updateFilter("ordering", e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium outline-none dark:border-slate-700 dark:bg-navy-900"
        >
          <option value="-created_at">Newest Arrivals</option>
          <option value="price">Price: Low to High</option>
          <option value="-price">Price: High to Low</option>
          <option value="-rating_avg">Top Rated</option>
          <option value="-sold_count">Best Selling</option>
        </select>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Sidebar Filters */}
        <aside className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 h-fit lg:col-span-3 dark:border-slate-800 dark:bg-navy-900">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <SlidersHorizontal className="h-4 w-4 text-electric-600" /> Filters
            </h3>
            <button
              onClick={() =>
                setFilters({
                  category: fixedCategory || "",
                  brand: fixedBrand || "",
                  min_price: "",
                  max_price: "",
                  min_rating: "",
                  in_stock: false,
                  ordering: "-created_at",
                  page: 1,
                })
              }
              className="text-xs font-semibold text-electric-600 hover:underline"
            >
              Reset
            </button>
          </div>

          {!fixedCategory && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
                Category
              </label>
              <select
                value={filters.category}
                onChange={(e) => updateFilter("category", e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-800"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </div>
          )}

          {!fixedBrand && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
                Brand
              </label>
              <select
                value={filters.brand}
                onChange={(e) => updateFilter("brand", e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-800"
              >
                <option value="">All Brands</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.slug}>{b.name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
              Price Range (₹)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Min"
                value={filters.min_price}
                onChange={(e) => updateFilter("min_price", e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-800"
              />
              <input
                type="number"
                placeholder="Max"
                value={filters.max_price}
                onChange={(e) => updateFilter("max_price", e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
              Minimum Rating
            </label>
            <select
              value={filters.min_rating}
              onChange={(e) => updateFilter("min_rating", e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-800"
            >
              <option value="">Any Rating</option>
              <option value="4">4★ &amp; Above</option>
              <option value="3">3★ &amp; Above</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={filters.in_stock}
              onChange={(e) => updateFilter("in_stock", e.target.checked)}
              className="h-4 w-4 rounded accent-electric-600"
            />
            In Stock Only
          </label>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-80 animate-pulse rounded-2xl bg-slate-200 dark:bg-navy-800" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
              <p className="text-base font-semibold">No products match your filters.</p>
              <p className="mt-1 text-sm text-slate-500">Try widening your price range or clearing filters.</p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-2">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                <button
                  key={pg}
                  onClick={() => updateFilter("page", pg)}
                  className={`h-9 w-9 rounded-xl text-sm font-bold ${
                    filters.page === pg
                      ? "bg-electric-600 text-white"
                      : "border border-slate-200 bg-white hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-900"
                  }`}
                >
                  {pg}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
