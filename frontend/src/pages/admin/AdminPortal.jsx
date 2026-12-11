import {
  Activity,
  BarChart3,
  CheckCircle2,
  Shield,
  Store,
  Tag,
  Users,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../../api/client";
import { pushToast } from "../../store/slices/uiSlice";
import { extractErrorMessage, formatCurrency, formatDateTime, getStatusColor } from "../../utils/format";

export default function AdminPortal() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useSelector((s) => s.auth);

  const [tab, setTab] = useState("analytics");
  const [overview, setOverview] = useState(null);
  const [vendors, setVendors] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [commissions, setCommissions] = useState([]);
  const [newCoupon, setNewCoupon] = useState({
    code: "",
    description: "",
    discount_type: "PERCENTAGE",
    discount_value: 10,
    min_order_amount: 500,
    valid_from: new Date().toISOString().slice(0, 16),
    valid_until: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 16),
  });

  const loadAdmin = () => {
    api.get("/analytics/overview/").then((r) => setOverview(r.data)).catch(() => {});
    api.get("/vendors/?page_size=50").then((r) => setVendors(r.data.results || r.data || [])).catch(() => {});
    api.get("/analytics/customers/").then((r) => setCustomers(r.data || [])).catch(() => {});
    api.get("/coupons/?page_size=50").then((r) => setCoupons(r.data.results || r.data || [])).catch(() => {});
    api.get("/analytics/commissions/").then((r) => setCommissions(r.data || [])).catch(() => {});
    api.get("/analytics/audit-logs/").then((r) => setAuditLogs(r.data || [])).catch(() => {});
  };

  useEffect(() => {
    if (!isAuthenticated) return navigate("/login");
    if (user?.role !== "ADMIN") return;
    loadAdmin();
  }, [isAuthenticated, user, navigate]);

  if (user?.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Shield className="mx-auto h-12 w-12 text-rose-500" />
        <h1 className="mt-3 font-display text-2xl font-bold">Admin Access Required</h1>
        <p className="mt-2 text-sm text-slate-500">This portal is restricted to platform administrators.</p>
      </div>
    );
  }

  const handleVendorAction = async (vendorId, action) => {
    const reason = action !== "APPROVE" ? window.prompt(`Reason for ${action}:`) || "Policy review" : "";
    try {
      await api.post(`/vendors/${vendorId}/approve/`, { action, reason });
      dispatch(pushToast({ type: "success", message: `Vendor ${action}D` }));
      loadAdmin();
    } catch (err) {
      dispatch(pushToast({ type: "error", message: extractErrorMessage(err) }));
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    try {
      await api.post("/coupons/", {
        ...newCoupon,
        valid_from: new Date(newCoupon.valid_from).toISOString(),
        valid_until: new Date(newCoupon.valid_until).toISOString(),
      });
      dispatch(pushToast({ type: "success", message: "Coupon created!" }));
      setNewCoupon({ ...newCoupon, code: "", description: "" });
      loadAdmin();
    } catch (err) {
      dispatch(pushToast({ type: "error", message: extractErrorMessage(err) }));
    }
  };

  const kpis = overview?.kpis || {};

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-electric-600">Enterprise Control Center</span>
          <h1 className="font-display text-3xl font-extrabold">NEXTRADE Admin Dashboard</h1>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: "analytics", label: "Analytics", icon: BarChart3 },
          { id: "vendors", label: `Vendors (${kpis.pending_vendors || 0} pending)`, icon: Store },
          { id: "coupons", label: "Coupons", icon: Tag },
          { id: "users", label: "Users & Commissions", icon: Users },
          { id: "audit", label: "Audit Logs", icon: Activity },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
              tab === t.id
                ? "bg-navy-900 text-white dark:bg-electric-600"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800"
            }`}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      {tab === "analytics" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Total Revenue", value: formatCurrency(kpis.total_revenue || 0) },
              { label: "Total Orders", value: kpis.total_orders ?? 0 },
              { label: "Total Vendors", value: kpis.total_vendors ?? 0 },
              { label: "Platform Commissions", value: formatCurrency(kpis.total_commissions || 0) },
            ].map((c) => (
              <div key={c.label} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
                <p className="text-xs font-semibold uppercase text-slate-400">{c.label}</p>
                <p className="mt-2 font-display text-2xl font-extrabold">{c.value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
              <h3 className="mb-4 font-display text-lg font-bold">Revenue Trends</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={overview?.revenue_trends || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="revenue" stroke="#2563EB" strokeWidth={3} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
              <h3 className="mb-4 font-display text-lg font-bold">Order Status Breakdown</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview?.status_breakdown || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                    <XAxis dataKey="status" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="#7C3AED" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
              <h3 className="mb-3 font-bold">Best-Selling Products</h3>
              <div className="space-y-2 text-sm">
                {(overview?.best_selling_products || []).map((p) => (
                  <div key={p.product_id} className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                    <span className="truncate font-medium">{p.product_name}</span>
                    <span className="font-bold text-electric-600">{formatCurrency(p.revenue)} ({p.units} sold)</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
              <h3 className="mb-3 font-bold">Top Vendors</h3>
              <div className="space-y-2 text-sm">
                {(overview?.top_vendors || []).map((v) => (
                  <div key={v.id} className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                    <span className="font-medium">{v.business_name}</span>
                    <span className="font-bold text-emerald-600">{formatCurrency(v.total_sales)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "vendors" && (
        <div className="space-y-3">
          {vendors.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-bold">{v.business_name}</p>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${getStatusColor(v.approval_status)}`}>{v.approval_status}</span>
                </div>
                <p className="text-xs text-slate-500">{v.business_email} · {v.city}, {v.state}</p>
              </div>
              <div className="flex gap-2">
                {v.approval_status !== "APPROVED" && (
                  <button onClick={() => handleVendorAction(v.id, "APPROVE")} className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </button>
                )}
                {v.approval_status !== "REJECTED" && (
                  <button onClick={() => handleVendorAction(v.id, "REJECT")} className="inline-flex items-center gap-1 rounded-xl border border-rose-500 px-3.5 py-2 text-xs font-bold text-rose-600">
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "coupons" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleCreateCoupon} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-navy-900">
            <h3 className="font-bold">Create Promo Coupon</h3>
            <input required placeholder="CODE (e.g. MEGA20)" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-800" />
            <input placeholder="Description" value={newCoupon.description} onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-800" />
            <select value={newCoupon.discount_type} onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-800">
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FIXED">Fixed Amount (₹)</option>
            </select>
            <input required type="number" placeholder="Discount Value" value={newCoupon.discount_value} onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-800" />
            <input required type="number" placeholder="Min Order Amount" value={newCoupon.min_order_amount} onChange={(e) => setNewCoupon({ ...newCoupon, min_order_amount: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-800" />
            <button type="submit" className="w-full rounded-xl bg-electric-600 py-2.5 text-sm font-bold text-white">Create Coupon</button>
          </form>

          <div className="space-y-3 lg:col-span-8">
            {coupons.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-navy-900">
                <div>
                  <span className="font-mono text-sm font-extrabold text-electric-600">{c.code}</span>
                  <p className="text-xs text-slate-500">{c.description} · Min {formatCurrency(c.min_order_amount)}</p>
                </div>
                <span className="text-xs font-bold">{c.used_count}/{c.usage_limit} used</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "users" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
            <h3 className="mb-3 font-bold">Platform Users</h3>
            <div className="space-y-2 text-xs">
              {customers.map((u) => (
                <div key={u.id} className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <div>
                    <p className="font-bold">{u.email}</p>
                    <p className="text-slate-400">{u.role} · {u.is_active ? "Active" : "Disabled"}</p>
                  </div>
                  <button
                    onClick={async () => {
                      await api.post(`/analytics/customers/${u.id}/toggle-active/`);
                      loadAdmin();
                    }}
                    className="rounded-lg border px-2.5 py-1 font-semibold"
                  >
                    Toggle
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
            <h3 className="mb-3 font-bold">Vendor Commissions</h3>
            <div className="space-y-2 text-xs">
              {commissions.map((c) => (
                <div key={c.id} className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <div>
                    <p className="font-bold">{c.vendor_name} · {c.vendor_order_number}</p>
                    <p className="text-slate-400">Fee: {formatCurrency(c.commission_amount)} · Net: {formatCurrency(c.net_payout)}</p>
                  </div>
                  {c.payout_status === "PENDING" ? (
                    <button
                      onClick={async () => {
                        await api.post(`/analytics/commissions/${c.id}/settle/`);
                        loadAdmin();
                      }}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white"
                    >
                      Settle
                    </button>
                  ) : (
                    <span className="font-bold text-emerald-600">{c.payout_status}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 uppercase text-slate-500 dark:border-slate-800">
              <tr>
                <th className="p-3">Time</th>
                <th className="p-3">Actor</th>
                <th className="p-3">Action</th>
                <th className="p-3">Resource</th>
                <th className="p-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="p-3 text-slate-400">{formatDateTime(log.created_at)}</td>
                  <td className="p-3 font-semibold">{log.actor_email || "System"}</td>
                  <td className="p-3 font-mono font-bold text-electric-600">{log.action}</td>
                  <td className="p-3">{log.resource_type} #{log.resource_id}</td>
                  <td className="p-3 text-slate-400">{log.ip_address || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
