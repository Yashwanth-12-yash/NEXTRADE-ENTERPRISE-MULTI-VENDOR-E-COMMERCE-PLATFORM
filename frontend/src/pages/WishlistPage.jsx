import { Heart, ShoppingCart, Trash2 } from "lucide-react";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { fetchCart } from "../store/slices/cartSlice";
import { pushToast } from "../store/slices/uiSlice";
import {
  fetchWishlist,
  moveWishlistToCart,
  removeFromWishlist,
} from "../store/slices/wishlistSlice";
import { FALLBACK_PRODUCT_IMAGE, formatCurrency } from "../utils/format";

export default function WishlistPage() {
  const dispatch = useDispatch();
  const { isAuthenticated } = useSelector((s) => s.auth);
  const { items } = useSelector((s) => s.wishlist);

  useEffect(() => {
    if (isAuthenticated) dispatch(fetchWishlist());
  }, [dispatch, isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Heart className="mx-auto h-12 w-12 text-slate-400" />
        <h2 className="mt-4 font-display text-2xl font-bold">Sign in to view your Wishlist</h2>
        <Link to="/login" className="mt-5 inline-block rounded-xl bg-electric-600 px-6 py-3 text-sm font-bold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  const handleMove = async (id) => {
    const res = await dispatch(moveWishlistToCart(id));
    if (moveWishlistToCart.fulfilled.match(res)) {
      dispatch(fetchCart());
      dispatch(pushToast({ type: "success", message: "Moved to cart!" }));
    } else {
      dispatch(pushToast({ type: "error", message: res.payload || "Out of stock" }));
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 font-display text-3xl font-extrabold">My Wishlist ({items.length})</h1>
      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center dark:border-slate-700 dark:bg-navy-900">
          <Heart className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-3 font-bold">Your wishlist is empty</p>
          <Link to="/products" className="mt-4 inline-block rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-bold text-white">
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((w) => (
            <div key={w.id} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-navy-900">
              <Link to={`/products/${w.product.slug}`} className="aspect-[4/3] overflow-hidden rounded-xl bg-slate-100">
                <img
                  src={w.product.primary_image || FALLBACK_PRODUCT_IMAGE}
                  alt={w.product.name}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                  }}
                  className="h-full w-full object-cover"
                />
              </Link>
              <Link to={`/products/${w.product.slug}`} className="mt-3 line-clamp-2 text-sm font-bold hover:text-electric-600">
                {w.product.name}
              </Link>
              <p className="mt-1 text-base font-extrabold text-electric-600">
                {formatCurrency(w.product.effective_price)}
              </p>
              <div className="mt-auto flex gap-2 pt-4">
                <button
                  onClick={() => handleMove(w.id)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-navy-900 py-2 text-xs font-bold text-white hover:bg-electric-600"
                >
                  <ShoppingCart className="h-3.5 w-3.5" /> Move to Cart
                </button>
                <button
                  onClick={() => dispatch(removeFromWishlist(w.id))}
                  className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:text-rose-600 dark:border-slate-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
