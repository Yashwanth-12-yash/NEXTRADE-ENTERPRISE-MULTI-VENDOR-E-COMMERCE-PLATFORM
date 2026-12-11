import { CheckCircle2, CreditCard, MapPin, Plus, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { fetchCart, resetCartState } from "../store/slices/cartSlice";
import { pushToast } from "../store/slices/uiSlice";
import { extractErrorMessage, formatCurrency } from "../utils/format";

export default function CheckoutPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const cart = useSelector((s) => s.cart);
  const { isAuthenticated } = useSelector((s) => s.auth);

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [useNewAddress, setUseNewAddress] = useState(false);
  const [newAddress, setNewAddress] = useState({
    label: "Home",
    full_name: "",
    phone: "",
    address_line1: "",
    address_line2: "",
    city: "",
    state: "",
    postal_code: "",
    country: "India",
  });
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    dispatch(fetchCart());
    api.get("/users/addresses/").then((res) => {
      const list = res.data.results || res.data || [];
      setAddresses(list);
      if (list.length > 0) {
        const def = list.find((a) => a.is_default) || list[0];
        setSelectedAddressId(def.id);
      } else {
        setUseNewAddress(true);
      }
    });
    api.get("/payments/methods/").then((res) => setPaymentMethods(res.data || []));
  }, [dispatch, isAuthenticated, navigate]);

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let addrId = selectedAddressId;
      if (useNewAddress) {
        const saved = await api.post("/users/addresses/", newAddress);
        addrId = saved.data.id;
      }
      const res = await api.post("/orders/checkout/", {
        address_id: addrId,
        payment_method: paymentMethod,
        coupon_code: cart.coupon_code || "",
        notes,
      });
      dispatch(resetCartState());
      dispatch(
        pushToast({
          type: "success",
          message: `Order ${res.data.order.order_number} confirmed!`,
        })
      );
      navigate(`/orders/${res.data.order.order_number}`);
    } catch (err) {
      dispatch(
        pushToast({
          type: "error",
          message: extractErrorMessage(err, "Checkout failed. Please check your details."),
        })
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 font-display text-3xl font-extrabold">Secure Checkout</h1>

      <form onSubmit={handlePlaceOrder} className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Delivery Address */}
          <section className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                <MapPin className="h-5 w-5 text-electric-600" /> Delivery Address
              </h2>
              {addresses.length > 0 && (
                <button
                  type="button"
                  onClick={() => setUseNewAddress((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-electric-600 hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" /> {useNewAddress ? "Choose Saved" : "Add New Address"}
                </button>
              )}
            </div>

            {!useNewAddress && addresses.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {addresses.map((a) => (
                  <label
                    key={a.id}
                    className={`cursor-pointer rounded-2xl border p-4 transition ${
                      selectedAddressId === a.id
                        ? "border-electric-600 bg-electric-50/40 dark:bg-electric-600/10"
                        : "border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="addr"
                      className="sr-only"
                      checked={selectedAddressId === a.id}
                      onChange={() => setSelectedAddressId(a.id)}
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-electric-600">{a.label}</span>
                      {selectedAddressId === a.id && <CheckCircle2 className="h-4 w-4 text-electric-600" />}
                    </div>
                    <p className="mt-1 font-bold">{a.full_name}</p>
                    <p className="text-xs text-slate-500">{a.address_line1}, {a.city}, {a.state} {a.postal_code}</p>
                    <p className="mt-1 text-xs text-slate-500">Phone: {a.phone}</p>
                  </label>
                ))}
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <input required placeholder="Full Name" value={newAddress.full_name} onChange={(e) => setNewAddress({ ...newAddress, full_name: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
                <input required placeholder="Phone Number" value={newAddress.phone} onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
                <input required placeholder="Address Line 1" value={newAddress.address_line1} onChange={(e) => setNewAddress({ ...newAddress, address_line1: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
                <input required placeholder="City" value={newAddress.city} onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
                <input required placeholder="State" value={newAddress.state} onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
                <input required placeholder="Postal Code" value={newAddress.postal_code} onChange={(e) => setNewAddress({ ...newAddress, postal_code: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
                <input placeholder="Country" value={newAddress.country} onChange={(e) => setNewAddress({ ...newAddress, country: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
              </div>
            )}
          </section>

          {/* Payment Method */}
          <section className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
            <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold">
              <CreditCard className="h-5 w-5 text-electric-600" /> Payment Method
            </h2>
            <div className="space-y-3">
              {paymentMethods.map((pm) => (
                <label
                  key={pm.code}
                  className={`flex items-start gap-3 rounded-2xl border p-4 ${
                    !pm.enabled ? "opacity-55 cursor-not-allowed" : "cursor-pointer"
                  } ${
                    paymentMethod === pm.code
                      ? "border-electric-600 bg-electric-50/40 dark:bg-electric-600/10"
                      : "border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    disabled={!pm.enabled}
                    checked={paymentMethod === pm.code}
                    onChange={() => setPaymentMethod(pm.code)}
                    className="mt-1 accent-electric-600"
                  />
                  <div>
                    <p className="text-sm font-bold">{pm.name}</p>
                    <p className="text-xs text-slate-500">{pm.description}</p>
                  </div>
                </label>
              ))}
            </div>
            <textarea
              placeholder="Optional delivery instructions..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="mt-4 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
            />
          </section>
        </div>

        {/* Summary */}
        <aside className="h-fit space-y-4 rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-4 dark:border-slate-800 dark:bg-navy-900">
          <h2 className="font-display text-lg font-bold">Order Summary ({cart.item_count} items)</h2>
          <div className="max-h-56 space-y-2 overflow-y-auto text-xs">
            {cart.items.map((i) => (
              <div key={i.id} className="flex justify-between gap-2">
                <span className="truncate">{i.product.name} x {i.quantity}</span>
                <span className="font-bold">{formatCurrency(i.line_total)}</span>
              </div>
            ))}
          </div>
          <dl className="space-y-2 border-t border-slate-100 pt-3 text-sm dark:border-slate-800">
            <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{formatCurrency(cart.subtotal)}</dd></div>
            {Number(cart.coupon_discount) > 0 && (
              <div className="flex justify-between text-emerald-600"><dt>Coupon ({cart.coupon_code})</dt><dd>-{formatCurrency(cart.coupon_discount)}</dd></div>
            )}
            <div className="flex justify-between"><dt className="text-slate-500">Shipping</dt><dd>{Number(cart.shipping_fee) === 0 ? "FREE" : formatCurrency(cart.shipping_fee)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Tax (GST)</dt><dd>{formatCurrency(cart.tax_amount)}</dd></div>
            <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold dark:border-slate-700">
              <dt>Total Payable</dt>
              <dd className="text-electric-600">{formatCurrency(cart.grand_total)}</dd>
            </div>
          </dl>
          <button
            type="submit"
            disabled={submitting || cart.items.length === 0}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-electric-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-electric-600/25 hover:bg-electric-700 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {submitting ? "Placing Order..." : "Confirm & Place Order"}
          </button>
        </aside>
      </form>
    </div>
  );
}
