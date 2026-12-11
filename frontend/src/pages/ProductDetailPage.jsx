import {
  ArrowLeftRight,
  CheckCircle2,
  Heart,
  ShieldCheck,
  ShoppingCart,
  Store,
  ThumbsUp,
  Truck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../api/client";
import ProductCard from "../components/ui/ProductCard";
import RatingStars from "../components/ui/RatingStars";
import { addToCart } from "../store/slices/cartSlice";
import { pushToast, toggleCompareItem } from "../store/slices/uiSlice";
import { addToWishlist } from "../store/slices/wishlistSlice";
import { FALLBACK_PRODUCT_IMAGE, formatCurrency, formatDate } from "../utils/format";

export default function ProductDetailPage() {
  const { slug } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isAuthenticated } = useSelector((s) => s.auth);

  const [product, setProduct] = useState(null);
  const [activeImage, setActiveImage] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState([]);
  const [sentiment, setSentiment] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [fbt, setFbt] = useState([]);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: "", comment: "" });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setActiveImage(0);
    setSelectedVariant(null);
    setQty(1);
    api
      .get(`/products/${slug}/`)
      .then((res) => {
        const p = res.data;
        setProduct(p);
        if (p.variants?.length > 0) setSelectedVariant(p.variants[0]);
        api.get(`/reviews/?product=${p.id}`).then((r) => setReviews(r.data.results || r.data || []));
        api.get(`/recommendations/sentiment/${p.id}/`).then((r) => setSentiment(r.data));
        api.get(`/recommendations/similar/${p.id}/`).then((r) => setSimilar(r.data || []));
        api.get(`/recommendations/frequently-bought-together/${p.id}/`).then((r) => setFbt(r.data || []));
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-3xl bg-slate-200 dark:bg-navy-800" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h2 className="text-2xl font-bold">Product Not Found</h2>
        <Link to="/products" className="mt-4 inline-block text-electric-600 underline">
          Return to Catalog
        </Link>
      </div>
    );
  }

  const images = product.images?.length
    ? product.images.map((i) => i.url || i.image_url)
    : [FALLBACK_PRODUCT_IMAGE];
  const displayPrice =
    selectedVariant?.price_override ?? product.effective_price;
  const availableStock = selectedVariant
    ? selectedVariant.stock
    : product.inventory?.available_quantity ?? product.stock_available ?? 0;

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    const res = await dispatch(
      addToCart({
        product_id: product.id,
        variant_id: selectedVariant?.id || null,
        quantity: qty,
      })
    );
    if (addToCart.fulfilled.match(res)) {
      dispatch(pushToast({ type: "success", message: "Added to shopping cart!" }));
    } else {
      dispatch(pushToast({ type: "error", message: res.payload || "Unable to add" }));
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    try {
      await api.post("/reviews/", { product: product.id, ...reviewForm });
      dispatch(pushToast({ type: "success", message: "Thank you! Review published." }));
      setReviewForm({ rating: 5, title: "", comment: "" });
      const [revRes, sentRes] = await Promise.all([
        api.get(`/reviews/?product=${product.id}`),
        api.get(`/recommendations/sentiment/${product.id}/`),
      ]);
      setReviews(revRes.data.results || revRes.data || []);
      setSentiment(sentRes.data);
    } catch (err) {
      dispatch(
        pushToast({
          type: "error",
          message: err?.response?.data?.[0] || err?.response?.data?.detail || "Could not submit review.",
        })
      );
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6">
      {/* Main Product Panel */}
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Gallery */}
        <div className="space-y-4 lg:col-span-6">
          <div className="aspect-square overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-900">
            <img
              src={images[activeImage] || FALLBACK_PRODUCT_IMAGE}
              alt={product.name}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
              }}
              className="h-full w-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImage(idx)}
                  className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 ${
                    activeImage === idx ? "border-electric-600" : "border-transparent opacity-70"
                  }`}
                >
                  <img src={img} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info & Purchase Box */}
        <div className="space-y-6 lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <Link to={`/category/${product.category_slug}`} className="text-electric-600 hover:underline">
                {product.category_name}
              </Link>
              {product.brand_slug && (
                <>
                  <span>/</span>
                  <Link to={`/brand/${product.brand_slug}`} className="text-violetaccent-600 hover:underline">
                    {product.brand_name}
                  </Link>
                </>
              )}
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-slate-700 dark:bg-navy-800 dark:text-slate-300">
                <Store className="h-3.5 w-3.5" /> Sold by {product.vendor_name}
              </span>
            </div>

            <h1 className="mt-2 font-display text-3xl font-extrabold text-navy-950 dark:text-white">
              {product.name}
            </h1>
            <p className="mt-1 text-xs text-slate-400">SKU: {selectedVariant?.sku || product.sku}</p>

            <div className="mt-3 flex items-center gap-4">
              <RatingStars rating={product.rating_avg} count={product.review_count} size="md" />
              <span className="text-xs font-semibold text-emerald-600">
                {availableStock > 0 ? `${availableStock} in stock` : "Out of stock"}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-100/80 p-4 dark:bg-navy-900">
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-extrabold text-navy-950 dark:text-white">
                {formatCurrency(displayPrice)}
              </span>
              {product.discount_price && Number(product.discount_price) < Number(product.price) && (
                <>
                  <span className="text-base text-slate-400 line-through">
                    {formatCurrency(product.price)}
                  </span>
                  <span className="rounded-full bg-electric-600 px-2.5 py-0.5 text-xs font-bold text-white">
                    Save {product.discount_percentage}%
                  </span>
                </>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">Inclusive of quality guarantee · Taxes calculated at checkout</p>
          </div>

          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {product.short_description || product.description}
          </p>

          {/* Variants */}
          {product.variants?.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-bold uppercase text-slate-500">Select Variant</p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const active = selectedVariant?.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariant(v)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                        active
                          ? "border-electric-600 bg-electric-50 text-electric-700 dark:bg-electric-600/20 dark:text-electric-300"
                          : "border-slate-200 hover:border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      {v.color_hex && (
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/20"
                          style={{ backgroundColor: v.color_hex }}
                        />
                      )}
                      {[v.color, v.size, v.material].filter(Boolean).join(" / ")}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity & Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3.5 py-2.5 text-sm font-bold"
              >
                -
              </button>
              <span className="px-3 text-sm font-bold">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, availableStock), q + 1))}
                className="px-3.5 py-2.5 text-sm font-bold"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={availableStock <= 0}
              onClick={handleAddToCart}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-electric-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-electric-600/25 hover:bg-electric-700 disabled:bg-slate-400"
            >
              <ShoppingCart className="h-4 w-4" /> Add to Cart
            </button>

            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) return navigate("/login");
                dispatch(addToWishlist(product.id));
                dispatch(pushToast({ type: "success", message: "Saved to wishlist" }));
              }}
              className="rounded-xl border border-slate-200 p-3 hover:border-rose-400 hover:text-rose-500 dark:border-slate-700"
              title="Add to Wishlist"
            >
              <Heart className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => dispatch(toggleCompareItem(product))}
              className="rounded-xl border border-slate-200 p-3 hover:border-electric-500 hover:text-electric-600 dark:border-slate-700"
              title="Compare"
            >
              <ArrowLeftRight className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <Truck className="h-4 w-4 text-electric-600" />
              Free delivery above ₹99
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <ShieldCheck className="h-4 w-4 text-violetaccent-600" />
              {product.warranty || "Verified Seller Warranty"}
            </div>
          </div>
        </div>
      </div>

      {/* Description & Technical Specifications */}
      <div className="grid gap-8 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 lg:grid-cols-12 dark:border-slate-800 dark:bg-navy-900">
        <div className="lg:col-span-6">
          <h2 className="font-display text-xl font-bold">Product Overview</h2>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {product.description}
          </p>
        </div>
        <div className="lg:col-span-6">
          <h2 className="font-display text-xl font-bold">Technical Specifications</h2>
          <dl className="mt-3 divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {Object.entries(product.specifications || {}).map(([k, v]) => (
              <div key={k} className="flex justify-between py-2.5">
                <dt className="font-medium text-slate-500">{k}</dt>
                <dd className="font-semibold text-navy-900 dark:text-white">{String(v)}</dd>
              </div>
            ))}
            {product.weight && (
              <div className="flex justify-between py-2.5">
                <dt className="font-medium text-slate-500">Weight</dt>
                <dd className="font-semibold">{product.weight} kg</dd>
              </div>
            )}
            {product.dimensions && (
              <div className="flex justify-between py-2.5">
                <dt className="font-medium text-slate-500">Dimensions</dt>
                <dd className="font-semibold">{product.dimensions}</dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {/* Frequently Bought Together */}
      {fbt.length > 0 && (
        <section>
          <h2 className="mb-5 font-display text-2xl font-extrabold">Frequently Bought Together</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {fbt.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Reviews & AI Sentiment Analysis */}
      <section className="grid gap-8 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 lg:grid-cols-12 dark:border-slate-800 dark:bg-navy-900">
        <div className="space-y-5 lg:col-span-5">
          <h2 className="font-display text-2xl font-extrabold">Customer Reviews &amp; AI Sentiment</h2>
          {sentiment && (
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-navy-800">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">Overall Sentiment</span>
                <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  {sentiment.overall_sentiment} ({sentiment.positive_percentage}% Positive)
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-white p-2 dark:bg-navy-900">
                  <p className="font-bold text-emerald-600">{sentiment.positive}</p>
                  <p className="text-slate-500">Positive</p>
                </div>
                <div className="rounded-xl bg-white p-2 dark:bg-navy-900">
                  <p className="font-bold text-amber-500">{sentiment.neutral}</p>
                  <p className="text-slate-500">Neutral</p>
                </div>
                <div className="rounded-xl bg-white p-2 dark:bg-navy-900">
                  <p className="font-bold text-rose-500">{sentiment.negative}</p>
                  <p className="text-slate-500">Negative</p>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmitReview} className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="text-sm font-bold">Write a Review</h3>
            <div>
              <label className="text-xs font-semibold text-slate-500">Rating</label>
              <select
                value={reviewForm.rating}
                onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-800"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n} Star{n > 1 ? "s" : ""}</option>
                ))}
              </select>
            </div>
            <input
              placeholder="Headline"
              value={reviewForm.title}
              onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-800"
            />
            <textarea
              required
              rows={3}
              placeholder="Share your experience..."
              value={reviewForm.comment}
              onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-800"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-navy-900 py-2.5 text-sm font-semibold text-white hover:bg-electric-600"
            >
              Submit Review
            </button>
          </form>
        </div>

        <div className="space-y-4 lg:col-span-7">
          {reviews.length === 0 ? (
            <p className="text-sm text-slate-500">No reviews yet. Be the first to review this product!</p>
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">{rev.user_name || rev.username}</span>
                    {rev.is_verified_purchase && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" /> Verified Buyer
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">{formatDate(rev.created_at)}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <RatingStars rating={rev.rating} />
                  <span className="text-[11px] font-semibold text-slate-400">Sentiment: {rev.sentiment}</span>
                </div>
                {rev.title && <p className="mt-2 text-sm font-bold">{rev.title}</p>}
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{rev.comment}</p>
                <button
                  type="button"
                  onClick={async () => {
                    const r = await api.post(`/reviews/${rev.id}/helpful/`);
                    setReviews((prev) =>
                      prev.map((item) =>
                        item.id === rev.id ? { ...item, helpful_count: r.data.helpful_count } : item
                      )
                    );
                  }}
                  className="mt-2 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-electric-600"
                >
                  <ThumbsUp className="h-3.5 w-3.5" /> Helpful ({rev.helpful_count})
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Similar Products */}
      {similar.length > 0 && (
        <section>
          <h2 className="mb-5 font-display text-2xl font-extrabold">Similar Products</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
