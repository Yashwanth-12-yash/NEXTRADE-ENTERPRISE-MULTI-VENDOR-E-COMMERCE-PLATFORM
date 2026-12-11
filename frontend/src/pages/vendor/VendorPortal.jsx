import {
  AlertTriangle,
  BarChart3,
  Box,
  DollarSign,
  Package,
  Plus,
  Sparkles,
  Store,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../../api/client";
import { pushToast } from "../../store/slices/uiSlice";
import { extractErrorMessage, formatCurrency, getStatusColor } from "../../utils/format";

const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export default function VendorPortal() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useSelector((s) => s.auth);

  const [tab, setTab] = useState("overview");
  const [dashboard, setDashboard] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [commissions, setCommissions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newProd, setNewProd] = useState({
    name: "",
    sku: "",
    category: "",
    brand: "",
    price: "",
    discount_price: "",
    stock_quantity: 20,
    short_description: "",
    description: "",
    image_url: "",
    warranty: "1 Year Manufacturer Warranty",
  });

  const loadAll = () => {
    api.get("/vendors/dashboard/").then((r) => setDashboard(r.data)).catch(() => {});
    api.get("/products/my-products/?page_size=50").then((r) => setProducts(r.data.results || [])).catch(() => {});
    api.get("/orders/vendor-orders/?page_size=50").then((r) => setOrders(r.data.results || [])).catch(() => {});
    api.get("/vendors/commissions/").then((r) => setCommissions(r.data.results || r.data || [])).catch(() => {});
    api.get("/categories/").then((r) => setCategories(r.data || [])).catch(() => {});
    api.get("/brands/").then((r) => setBrands(r.data || [])).catch(() => {});
  };

  useEffect(() => {
    if (!isAuthenticated) return navigate("/login");
    loadAll();
  }, [isAuthenticated, navigate]);

  const handleGenerateCopy = async () => {
    if (!newProd.name.trim()) {
      return dispatch(pushToast({ type: "info", message: "Enter a product name first." }));
    }
    try {
      const catName = categories.find((c) => String(c.id) === String(newProd.category))?.name || "";
      const brandName = brands.find((b) => String(b.id) === String(newProd.brand))?.name || "";
      const res = await api.post("/recommendations/generate-description/", {
        name: newProd.name,
        category: catName,
        brand: brandName,
      });
      setNewProd((prev) => ({
        ...prev,
        short_description: res.data.short_description,
        description: res.data.description,
      }));
      dispatch(pushToast({ type: "success", message: "AI description generated!" }));
    } catch (err) {
      dispatch(pushToast({ type: "error", message: extractErrorMessage(err) }));
    }
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    try {
      await api.post("/products/", {
        name: newProd.name,
        sku: newProd.sku,
        category: Number(newProd.category),
        brand: newProd.brand ? Number(newProd.brand) : null,
        price: newProd.price,
        discount_price: newProd.discount_price || null,
        stock_quantity: Number(newProd.stock_quantity),
        short_description: newProd.short_description,
        description: newProd.description,
        warranty: newProd.warranty,
        image_urls: newProd.image_url ? [newProd.image_url] : [],
      });
      dispatch(pushToast({ type: "success", message: "Product published!" }));
      setShowAddModal(false);
      loadAll();
    } catch (err) {
      dispatch(pushToast({ type: "error", message: extractErrorMessage(err) }));
    }
  };

  const handleUpdateOrderStatus = async (voId, statusVal) => {
    try {
      await api.patch(`/orders/vendor-orders/${voId}/update-status/`, { status: statusVal });
      dispatch(pushToast({ type: "success", message: `Sub-order updated to ${statusVal}` }));
      loadAll();
    } catch (err) {
      dispatch(pushToast({ type: "error", message: extractErrorMessage(err) }));
    }
  };

  if (user && !user.vendor_status && user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Store className="mx-auto h-12 w-12 text-violetaccent-600" />
        <h2 className="mt-3 font-display text-2xl font-bold">Become a NEXTRADE Vendor</h2>
        <p className="mt-2 text-sm text-slate-500">Complete your seller onboarding to unlock your vendor dashboard.</p>
        <Link to="/vendor/register" className="mt-5 inline-block rounded-xl bg-violetaccent-600 px-6 py-3 text-sm font-bold text-white">
          Register Your Store
        </Link>
      </div>
    );
  }

  const vendorInfo = dashboard?.vendor;
  const kpis = dashboard?.kpis || {};

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-violetaccent-600">Seller Portal</span>
          <h1 className="font-display text-3xl font-extrabold">
            {vendorInfo?.business_name || "Vendor Dashboard"}
          </h1>
        </div>
        {vendorInfo && (
          <span className={`rounded-full px-3.5 py-1 text-xs font-bold ${getStatusColor(vendorInfo.approval_status)}`}>
            Status: {vendorInfo.approval_status}
          </span>
        )}
      </div>

      {vendorInfo && vendorInfo.approval_status !== "APPROVED" && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <span>Your seller account is currently <strong>{vendorInfo.approval_status}</strong>. An administrator must approve your store before you can publish products.</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: "overview", label: "Overview", icon: BarChart3 },
          { id: "products", label: `Products (${products.length})`, icon: Box },
          { id: "orders", label: `Orders (${orders.length})`, icon: Package },
          { id: "commissions", label: "Commissions", icon: DollarSign },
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

      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Gross Revenue", value: formatCurrency(kpis.total_revenue || 0) },
              { label: "Net Payout", value: formatCurrency(kpis.net_payout || 0) },
              { label: "Pending Orders", value: kpis.pending_orders ?? 0 },
              { label: "Low Stock Alerts", value: kpis.low_stock_products ?? 0 },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
                <p className="text-xs font-semibold uppercase text-slate-400">{card.label}</p>
                <p className="mt-2 font-display text-2xl font-extrabold">{card.value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
            <h3 className="mb-4 font-display text-lg font-bold">Monthly Revenue Performance</h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dashboard?.sales_chart || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Area type="monotone" dataKey="revenue" stroke="#2563EB" fill="#3B82F633" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === "products" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setShowAddModal(true)}
              disabled={vendorInfo?.approval_status !== "APPROVED"}
              className="inline-flex items-center gap-2 rounded-xl bg-electric-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-electric-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> Add New Product
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 text-xs uppercase text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="p-4">Product</th>
                  <th className="p-4">SKU</th>
                  <th className="p-4">Price</th>
                  <th className="p-4">Stock</th>
                  <th className="p-4">Sold</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="p-4 font-semibold">{p.name}</td>
                    <td className="p-4 font-mono text-xs">{p.sku}</td>
                    <td className="p-4 font-bold">{formatCurrency(p.effective_price)}</td>
                    <td className="p-4">
                      <input
                        type="number"
                        defaultValue={p.stock_available}
                        onBlur={async (e) => {
                          await api.patch(`/products/${p.id}/inventory/`, { quantity: Number(e.target.value) });
                          dispatch(pushToast({ type: "success", message: "Inventory updated" }));
                        }}
                        className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-xs dark:border-slate-700 dark:bg-navy-800"
                      />
                    </td>
                    <td className="p-4">{p.sold_count}</td>
                    <td className="p-4 text-right">
                      <button
                        onClick={async () => {
                          if (!window.confirm("Delete this product?")) return;
                          await api.delete(`/products/${p.id}/`);
                          loadAll();
                        }}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "orders" && (
        <div className="space-y-4">
          {orders.map((vo) => (
            <div key={vo.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-bold">{vo.vendor_order_number} (Order {vo.order_number})</p>
                  <p className="text-xs text-slate-500">Customer: {vo.customer_email} · Total: {formatCurrency(vo.total_amount)}</p>
                </div>
                <select
                  value={vo.status}
                  onChange={(e) => handleUpdateOrderStatus(vo.id, e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-navy-800"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "commissions" && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 text-xs uppercase text-slate-500 dark:border-slate-800">
              <tr>
                <th className="p-4">Sub-Order</th>
                <th className="p-4">Gross</th>
                <th className="p-4">Commission</th>
                <th className="p-4">Net Payout</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {commissions.map((c) => (
                <tr key={c.id}>
                  <td className="p-4 font-mono text-xs">{c.vendor_order_number}</td>
                  <td className="p-4">{formatCurrency(c.gross_amount)}</td>
                  <td className="p-4 text-rose-600">-{formatCurrency(c.commission_amount)}</td>
                  <td className="p-4 font-bold text-emerald-600">{formatCurrency(c.net_payout)}</td>
                  <td className="p-4"><span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${getStatusColor(c.payout_status)}`}>{c.payout_status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-navy-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold">Add Marketplace Product</h3>
              <button onClick={() => setShowAddModal(false)} className="text-sm font-bold text-slate-400">Close</button>
            </div>
            <form onSubmit={handleCreateProduct} className="grid gap-3 sm:grid-cols-2">
              <input required placeholder="Product Name" value={newProd.name} onChange={(e) => setNewProd({ ...newProd, name: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
              <input required placeholder="SKU (unique)" value={newProd.sku} onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
              <select required value={newProd.category} onChange={(e) => setNewProd({ ...newProd, category: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800">
                <option value="">Select Category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select value={newProd.brand} onChange={(e) => setNewProd({ ...newProd, brand: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800">
                <option value="">Select Brand (Optional)</option>
                {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <input required type="number" placeholder="Price" value={newProd.price} onChange={(e) => setNewProd({ ...newProd, price: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
              <input type="number" placeholder="Discount Price (Optional)" value={newProd.discount_price} onChange={(e) => setNewProd({ ...newProd, discount_price: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
              <input required type="number" placeholder="Initial Stock" value={newProd.stock_quantity} onChange={(e) => setNewProd({ ...newProd, stock_quantity: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
              <input placeholder="Primary Image URL" value={newProd.image_url} onChange={(e) => setNewProd({ ...newProd, image_url: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />

              <div className="sm:col-span-2 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Description</span>
                <button type="button" onClick={handleGenerateCopy} className="inline-flex items-center gap-1 rounded-lg bg-violetaccent-600 px-3 py-1 text-xs font-bold text-white">
                  <Sparkles className="h-3.5 w-3.5" /> AI Generate Description
                </button>
              </div>
              <input placeholder="Short Summary" value={newProd.short_description} onChange={(e) => setNewProd({ ...newProd, short_description: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
              <textarea required rows={4} placeholder="Full Description" value={newProd.description} onChange={(e) => setNewProd({ ...newProd, description: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
              <button type="submit" className="sm:col-span-2 rounded-xl bg-electric-600 py-3 text-sm font-bold text-white hover:bg-electric-700">
                Publish Product
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
