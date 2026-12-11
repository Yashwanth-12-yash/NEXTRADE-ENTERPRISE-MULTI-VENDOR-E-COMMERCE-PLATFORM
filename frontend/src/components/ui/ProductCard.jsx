import { motion } from "framer-motion";
import { ArrowLeftRight, Heart, ShoppingCart, Store } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { addToCart } from "../../store/slices/cartSlice";
import { pushToast, toggleCompareItem } from "../../store/slices/uiSlice";
import { addToWishlist, removeFromWishlist } from "../../store/slices/wishlistSlice";
import { FALLBACK_PRODUCT_IMAGE, formatCurrency } from "../../utils/format";
import RatingStars from "./RatingStars";

export default function ProductCard({ product }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isAuthenticated } = useSelector((s) => s.auth);
  const wishlistItems = useSelector((s) => s.wishlist.items);
  const compareItems = useSelector((s) => s.ui.compareItems);

  const wishItem = wishlistItems.find((w) => w.product?.id === product.id);
  const isCompared = compareItems.some((c) => c.id === product.id);
  const inStock = (product.stock_available ?? 1) > 0;

  const handleAddToCart = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    const res = await dispatch(addToCart({ product_id: product.id, quantity: 1 }));
    if (addToCart.fulfilled.match(res)) {
      dispatch(pushToast({ type: "success", message: `Added "${product.name}" to cart` }));
    } else {
      dispatch(pushToast({ type: "error", message: res.payload || "Could not add to cart" }));
    }
  };

  const handleToggleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    if (wishItem) {
      await dispatch(removeFromWishlist(wishItem.id));
      dispatch(pushToast({ type: "info", message: "Removed from wishlist" }));
    } else {
      await dispatch(addToWishlist(product.id));
      dispatch(pushToast({ type: "success", message: "Saved to wishlist" }));
    }
  };

  const handleCompare = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dispatch(toggleCompareItem(product));
  };

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-shadow hover:shadow-xl dark:border-slate-800 dark:bg-navy-900"
    >
      <Link to={`/products/${product.slug}`} className="relative aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-navy-800">
        <img
          src={product.primary_image || FALLBACK_PRODUCT_IMAGE}
          alt={product.name}
          onError={(e) => {
            e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
          }}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {product.discount_percentage > 0 && (
            <span className="rounded-full bg-electric-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow">
              -{product.discount_percentage}%
            </span>
          )}
          {product.is_flash_sale && (
            <span className="rounded-full bg-violetaccent-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow">
              FLASH
            </span>
          )}
          {!inStock && (
            <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
              OUT OF STOCK
            </span>
          )}
        </div>
        <div className="absolute right-3 top-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={handleToggleWishlist}
            title="Save to wishlist"
            className={`flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition ${
              wishItem
                ? "bg-rose-500 text-white"
                : "bg-white/90 text-slate-700 hover:bg-white dark:bg-navy-900/80 dark:text-slate-200"
            }`}
          >
            <Heart className={`h-4 w-4 ${wishItem ? "fill-current" : ""}`} />
          </button>
          <button
            type="button"
            onClick={handleCompare}
            title="Compare product"
            className={`flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition ${
              isCompared
                ? "bg-electric-600 text-white"
                : "bg-white/90 text-slate-700 hover:bg-white dark:bg-navy-900/80 dark:text-slate-200"
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="truncate font-medium text-electric-600 dark:text-electric-500">
            {product.brand_name || product.category_name}
          </span>
          <span className="inline-flex items-center gap-1 truncate">
            <Store className="h-3 w-3" />
            {product.vendor_name}
          </span>
        </div>

        <Link
          to={`/products/${product.slug}`}
          className="line-clamp-2 text-sm font-semibold text-navy-900 transition-colors hover:text-electric-600 dark:text-white dark:hover:text-electric-500"
        >
          {product.name}
        </Link>

        <div className="mt-2">
          <RatingStars rating={product.rating_avg} count={product.review_count} />
        </div>

        <div className="mt-auto pt-3 flex items-end justify-between gap-2">
          <div>
            <div className="text-lg font-extrabold text-navy-950 dark:text-white">
              {formatCurrency(product.effective_price)}
            </div>
            {product.discount_price && Number(product.discount_price) < Number(product.price) && (
              <div className="text-xs text-slate-400 line-through">
                {formatCurrency(product.price)}
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={!inStock}
            onClick={handleAddToCart}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-electric-600 disabled:cursor-not-allowed disabled:bg-slate-300 dark:bg-electric-600 dark:hover:bg-electric-500"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </div>
    </motion.div>
  );
}
