import { ArrowRight, ShoppingBag, Tag, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import {
  applyCartCoupon,
  fetchCart,
  removeCartCoupon,
  removeCartItem,
  updateCartItem,
} from "../store/slices/cartSlice";
import { pushToast } from "../store/slices/uiSlice";
import { FALLBACK_PRODUCT_IMAGE, formatCurrency } from "../utils/format";

export default function CartPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isAuthenticated } = useSelector((s) => s.auth);
  const cart = useSelector((s) => s.cart);
  const [couponInput, setCouponInput] = useState("");

  useEffect(() => {
    if (isAuthenticated) dispatch(fetchCart());
  }, [dispatch, isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ShoppingBag className="mx-auto h-12 w-12 text-slate-400" />
        <h2 className="mt-4 font-display text-2xl font-bold">Sign in to view your Cart</h2>
        <Link to="/login" className="mt-5 inline-block rounded-xl bg-electric-600 px-6 py-3 text-sm font-bold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = await dispatch(applyCartCoupon(couponInput.trim()));
    if (applyCartCoupon.fulfilled.match(res)) {
      dispatch(pushToast({ type: "success", message: `Coupon ${couponInput.toUpperCase()} applied!` }));
      setCouponInput("");
    } else {
      dispatch(pushToast({ type: "error", message: res.payload || "Invalid coupon" }));
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 font-display text-3xl font-extrabold">Shopping Cart ({cart.item_count})</h1>

      {cart.items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center dark:border-slate-700 dark:bg-navy-900">
          <ShoppingBag className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-3 text-lg font-bold">Your cart is empty</p>
          <p className="mt-1 text-sm text-slate-500">Discover trending tech, fashion, and home essentials.</p>
          <Link to="/products" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-electric-600 px-6 py-3 text-sm font-bold text-white">
            Start Shopping <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {cart.items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-navy-900"
              >
                <img
                  src={item.product.primary_image || FALLBACK_PRODUCT_IMAGE}
                  alt={item.product.name}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                  }}
                  className="h-24 w-24 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <Link to={`/products/${item.product.slug}`} className="font-bold text-navy-900 hover:text-electric-600 dark:text-white">
                    {item.product.name}
                  </Link>
                  <p className="text-xs text-slate-500">
                    Seller: {item.product.vendor_name}
                    {item.variant && ` · ${[item.variant.color, item.variant.size].filter(Boolean).join(" / ")}`}
                  </p>
                  <p className="mt-1 text-sm font-extrabold text-electric-600">
                    {formatCurrency(item.unit_price)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700">
                    <button
                      onClick={() => dispatch(updateCartItem({ itemId: item.id, quantity: item.quantity - 1 }))}
                      className="px-3 py-1.5 text-sm font-bold"
                    >
                      -
                    </button>
                    <span className="px-2.5 text-sm font-bold">{item.quantity}</span>
                    <button
                      onClick={async () => {
                        const r = await dispatch(updateCartItem({ itemId: item.id, quantity: item.quantity + 1 }));
                        if (updateCartItem.rejected.match(r)) {
                          dispatch(pushToast({ type: "error", message: r.payload }));
                        }
                      }}
                      className="px-3 py-1.5 text-sm font-bold"
                    >
                      +
                    </button>
                  </div>
                  <div className="w-24 text-right font-bold">{formatCurrency(item.line_total)}</div>
                  <button
                    onClick={() => dispatch(removeCartItem(item.id))}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <aside className="h-fit space-y-5 rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-4 dark:border-slate-800 dark:bg-navy-900">
            <h2 className="font-display text-lg font-bold">Order Summary</h2>

            <form onSubmit={handleApplyCoupon} className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Coupon (e.g. WELCOME15)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs uppercase outline-none dark:border-slate-700 dark:bg-navy-800"
                />
              </div>
              <button className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white hover:bg-electric-600">
                Apply
              </button>
            </form>

            {cart.coupon_code && (
              <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                <span>Applied: {cart.coupon_code}</span>
                <button onClick={() => dispatch(removeCartCoupon())} className="underline">Remove</button>
              </div>
            )}

            <dl className="space-y-2.5 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
              <div className="flex justify-between">
                <dt className="text-slate-500">Subtotal</dt>
                <dd className="font-semibold">{formatCurrency(cart.subtotal)}</dd>
              </div>
              {Number(cart.product_savings) > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <dt>Catalog Discount</dt>
                  <dd>-{formatCurrency(cart.product_savings)}</dd>
                </div>
              )}
              {Number(cart.coupon_discount) > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <dt>Coupon Savings</dt>
                  <dd>-{formatCurrency(cart.coupon_discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-slate-500">Shipping</dt>
                <dd className="font-semibold">
                  {Number(cart.shipping_fee) === 0 ? "FREE" : formatCurrency(cart.shipping_fee)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Estimated GST (18%)</dt>
                <dd className="font-semibold">{formatCurrency(cart.tax_amount)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold dark:border-slate-700">
                <dt>Grand Total</dt>
                <dd className="text-electric-600">{formatCurrency(cart.grand_total)}</dd>
              </div>
            </dl>

            <button
              onClick={() => navigate("/checkout")}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-electric-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-electric-600/25 hover:bg-electric-700"
            >
              Proceed to Checkout <ArrowRight className="h-4 w-4" />
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
