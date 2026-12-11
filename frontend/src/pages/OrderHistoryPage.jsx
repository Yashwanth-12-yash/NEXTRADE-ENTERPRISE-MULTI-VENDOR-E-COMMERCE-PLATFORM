import { Eye, Package } from "lucide-react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client";
import { formatCurrency, formatDateTime, getStatusColor } from "../utils/format";

export default function OrderHistoryPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useSelector((s) => s.auth);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    api
      .get("/orders/")
      .then((res) => setOrders(res.data.results || res.data || []))
      .finally(() => setLoading(false));
  }, [isAuthenticated, navigate]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 font-display text-3xl font-extrabold">Order History</h1>

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200 dark:bg-navy-800" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-navy-900">
          <Package className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-3 font-bold">You haven't placed any orders yet.</p>
          <Link to="/products" className="mt-4 inline-block rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-bold text-white">
            Explore Marketplace
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-navy-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div>
                  <p className="font-mono text-sm font-extrabold text-navy-950 dark:text-white">
                    {order.order_number}
                  </p>
                  <p className="text-xs text-slate-500">Placed on {formatDateTime(order.created_at)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${getStatusColor(order.status)}`}>
                    {order.status}
                  </span>
                  <span className="text-base font-extrabold text-electric-600">
                    {formatCurrency(order.grand_total)}
                  </span>
                  <Link
                    to={`/orders/${order.order_number}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-electric-600"
                  >
                    <Eye className="h-3.5 w-3.5" /> Track &amp; Details
                  </Link>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300">
                <span>{order.items?.length || 0} item(s)</span>
                <span>·</span>
                <span>{order.vendor_orders?.length || 1} seller shipment(s)</span>
                <span>·</span>
                <span>Payment: {order.payment_method} ({order.payment_status})</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
