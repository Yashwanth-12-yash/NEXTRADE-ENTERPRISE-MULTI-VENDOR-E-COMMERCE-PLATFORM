import { FileText, RotateCcw, Truck, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../api/client";
import { pushToast } from "../store/slices/uiSlice";
import {
  extractErrorMessage,
  formatCurrency,
  formatDateTime,
  getStatusColor,
} from "../utils/format";

const TRACK_STEPS = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export default function OrderDetailTrackingPage() {
  const { orderNumber } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isAuthenticated } = useSelector((s) => s.auth);
  const [order, setOrder] = useState(null);
  const [invoice, setInvoice] = useState(null);
  const [returnReason, setReturnReason] = useState("");
  const [showReturn, setShowReturn] = useState(false);

  const loadOrder = () => {
    api
      .get(`/orders/${orderNumber}/`)
      .then((res) => setOrder(res.data))
      .catch(() => setOrder(null));
  };

  useEffect(() => {
    if (!isAuthenticated) return navigate("/login");
    loadOrder();
  }, [orderNumber, isAuthenticated, navigate]);

  if (!order) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <p className="text-lg font-bold">Loading order {orderNumber}...</p>
      </div>
    );
  }

  const activeIdx = TRACK_STEPS.indexOf(order.status);

  const handleCancel = async () => {
    if (!window.confirm("Cancel this order? Stock will be restored.")) return;
    try {
      await api.post(`/orders/${order.order_number}/cancel/`, {
        reason: "Customer requested cancellation",
      });
      dispatch(pushToast({ type: "info", message: "Order cancelled." }));
      loadOrder();
    } catch (err) {
      dispatch(pushToast({ type: "error", message: extractErrorMessage(err) }));
    }
  };

  const handleReturn = async (e) => {
    e.preventDefault();
    try {
      await api.post("/orders/returns/", { order: order.id, reason: returnReason });
      dispatch(pushToast({ type: "success", message: "Return request submitted!" }));
      setShowReturn(false);
      setReturnReason("");
    } catch (err) {
      dispatch(pushToast({ type: "error", message: extractErrorMessage(err) }));
    }
  };

  const loadInvoice = async () => {
    const res = await api.get(`/orders/${order.order_number}/invoice/`);
    setInvoice(res.data);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/orders" className="text-xs font-semibold text-electric-600 hover:underline">
            &larr; Back to Order History
          </Link>
          <h1 className="mt-1 font-display text-3xl font-extrabold">
            Order {order.order_number}
          </h1>
          <p className="text-xs text-slate-500">Placed {formatDateTime(order.created_at)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className={`rounded-full px-3.5 py-1 text-xs font-bold ${getStatusColor(order.status)}`}>
            {order.status}
          </span>
          <button
            onClick={loadInvoice}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold hover:bg-slate-100 dark:border-slate-700"
          >
            <FileText className="h-4 w-4" /> View Invoice
          </button>
          {["PENDING", "CONFIRMED", "PROCESSING", "PACKED"].includes(order.status) && (
            <button
              onClick={handleCancel}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500 px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-600 hover:text-white"
            >
              <XCircle className="h-4 w-4" /> Cancel Order
            </button>
          )}
          {order.status === "DELIVERED" && (
            <button
              onClick={() => setShowReturn((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white"
            >
              <RotateCcw className="h-4 w-4" /> Request Return
            </button>
          )}
        </div>
      </div>

      {/* Progress Tracker */}
      {activeIdx >= 0 && (
        <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
          <div className="flex min-w-[620px] items-center justify-between">
            {TRACK_STEPS.map((st, idx) => (
              <div key={st} className="flex flex-1 flex-col items-center text-center">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                    idx <= activeIdx
                      ? "bg-electric-600 text-white"
                      : "bg-slate-200 text-slate-500 dark:bg-navy-800"
                  }`}
                >
                  {idx + 1}
                </div>
                <span className="mt-2 text-[11px] font-semibold">{st.replaceAll("_", " ")}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {showReturn && (
        <form onSubmit={handleReturn} className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50/50 p-5 dark:border-amber-900 dark:bg-amber-950/20">
          <h3 className="text-sm font-bold">Submit Return / Refund Request</h3>
          <textarea
            required
            rows={3}
            value={returnReason}
            onChange={(e) => setReturnReason(e.target.value)}
            placeholder="Describe reason for return..."
            className="w-full rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700 dark:bg-navy-900"
          />
          <button type="submit" className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white">
            Submit Return Request
          </button>
        </form>
      )}

      {/* Multi-Vendor Shipments */}
      <div className="space-y-4">
        <h2 className="font-display text-xl font-bold">Seller Shipments &amp; Items</h2>
        {order.vendor_orders?.map((vo) => (
          <div key={vo.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <p className="text-sm font-bold">Seller: {vo.vendor_name}</p>
                <p className="text-xs text-slate-400">
                  Sub-order: {vo.vendor_order_number} · Tracking: {vo.shipment?.tracking_number || "Pending"}
                </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${getStatusColor(vo.status)}`}>
                {vo.status}
              </span>
            </div>

            <div className="space-y-2.5">
              {vo.items?.map((item) => (
                <div key={item.id} className="flex items-center justify-between text-sm">
                  <div>
                    <Link to={`/products/${item.product_slug}`} className="font-semibold hover:text-electric-600">
                      {item.product_name}
                    </Link>
                    <p className="text-xs text-slate-400">SKU: {item.sku} {item.variant_info && `· ${item.variant_info}`} · Qty: {item.quantity}</p>
                  </div>
                  <span className="font-bold">{formatCurrency(item.line_total)}</span>
                </div>
              ))}
            </div>

            {vo.shipment?.tracking_events?.length > 0 && (
              <div className="mt-4 rounded-xl bg-slate-50 p-3 dark:bg-navy-800">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-bold">
                  <Truck className="h-3.5 w-3.5 text-electric-600" /> Shipment Timeline ({vo.shipment.carrier})
                </p>
                <div className="space-y-1.5 text-xs">
                  {vo.shipment.tracking_events.map((ev, idx) => (
                    <div key={idx} className="flex justify-between gap-4">
                      <span><strong>{ev.status}</strong> — {ev.description}</span>
                      <span className="text-slate-400">{formatDateTime(ev.timestamp)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Invoice Modal */}
      {invoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-navy-900">
            <div className="mb-4 flex items-center justify-between border-b pb-3 dark:border-slate-800">
              <div>
                <h3 className="font-display text-lg font-extrabold">{invoice.invoice_number}</h3>
                <p className="text-xs text-slate-500">{invoice.seller_platform.name} · GSTIN: {invoice.seller_platform.tax_id}</p>
              </div>
              <button onClick={() => setInvoice(null)} className="rounded-lg border px-3 py-1 text-xs font-bold">Close</button>
            </div>
            <div className="space-y-3 text-sm">
              <p><strong>Billed To:</strong> {invoice.customer.name} ({invoice.customer.email})</p>
              <p className="text-xs text-slate-500">
                Ship To: {invoice.shipping_address.address_line1}, {invoice.shipping_address.city}, {invoice.shipping_address.state} {invoice.shipping_address.postal_code}
              </p>
              <table className="w-full border-t border-b py-2 text-xs dark:border-slate-800">
                <thead>
                  <tr className="text-left text-slate-500">
                    <th className="py-2">Item</th>
                    <th>Vendor</th>
                    <th>Qty</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.items.map((it, i) => (
                    <tr key={i} className="border-t dark:border-slate-800">
                      <td className="py-2 font-medium">{it.product_name}</td>
                      <td>{it.vendor}</td>
                      <td>{it.quantity}</td>
                      <td className="text-right font-bold">{formatCurrency(it.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="space-y-1 text-right text-xs">
                <p>Subtotal: {formatCurrency(invoice.totals.subtotal)}</p>
                <p>Discount: -{formatCurrency(invoice.totals.discount)}</p>
                <p>Shipping: {formatCurrency(invoice.totals.shipping_fee)}</p>
                <p>Tax: {formatCurrency(invoice.totals.tax_amount)}</p>
                <p className="text-base font-extrabold text-electric-600">Grand Total: {formatCurrency(invoice.totals.grand_total)}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
