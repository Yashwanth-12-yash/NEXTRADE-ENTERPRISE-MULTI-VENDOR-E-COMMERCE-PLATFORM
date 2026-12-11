import { ArrowLeftRight, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import api from "../../api/client";
import { clearCompare, toggleCompareItem } from "../../store/slices/uiSlice";
import { FALLBACK_PRODUCT_IMAGE, formatCurrency } from "../../utils/format";

export default function CompareFloatingBar() {
  const dispatch = useDispatch();
  const compareItems = useSelector((s) => s.ui.compareItems);
  const [openModal, setOpenModal] = useState(false);
  const [detailed, setDetailed] = useState([]);

  if (compareItems.length === 0) return null;

  const openComparison = async () => {
    setOpenModal(true);
    try {
      const ids = compareItems.map((i) => i.id).join(",");
      const res = await api.get(`/products/compare/?ids=${ids}`);
      setDetailed(res.data);
    } catch {
      setDetailed(compareItems);
    }
  };

  return (
    <>
      <div className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-2.5 shadow-2xl nt-glass dark:border-slate-700 dark:bg-navy-900/95">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="h-4 w-4 text-electric-600" />
          <span className="text-xs font-bold">Compare ({compareItems.length}/4)</span>
        </div>
        <div className="hidden sm:flex items-center gap-1.5">
          {compareItems.map((item) => (
            <span
              key={item.id}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs dark:bg-navy-800"
            >
              <span className="max-w-[90px] truncate">{item.name}</span>
              <button onClick={() => dispatch(toggleCompareItem(item))}>
                <X className="h-3 w-3 text-slate-400 hover:text-rose-500" />
              </button>
            </span>
          ))}
        </div>
        <button
          onClick={openComparison}
          className="rounded-xl bg-electric-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-electric-700"
        >
          Compare Now
        </button>
        <button
          onClick={() => dispatch(clearCompare())}
          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500"
          title="Clear comparison"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {openModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[85vh] w-full max-w-5xl overflow-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-navy-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">Product Specification Comparison</h3>
              <button onClick={() => setOpenModal(false)} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-navy-800">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-3 pr-4 font-semibold text-slate-500">Attribute</th>
                    {detailed.map((p) => (
                      <th key={p.id} className="min-w-[190px] py-3 px-3">
                        <Link to={`/products/${p.slug}`} onClick={() => setOpenModal(false)} className="block">
                          <img
                            src={p.primary_image || FALLBACK_PRODUCT_IMAGE}
                            alt={p.name}
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                            }}
                            className="mb-2 h-24 w-full rounded-xl object-cover"
                          />
                          <p className="line-clamp-2 font-bold text-navy-900 dark:text-white">{p.name}</p>
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-slate-500">Price</td>
                    {detailed.map((p) => (
                      <td key={p.id} className="px-3 py-2.5 font-bold text-electric-600">
                        {formatCurrency(p.effective_price)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-slate-500">Brand</td>
                    {detailed.map((p) => (
                      <td key={p.id} className="px-3 py-2.5">{p.brand_name || "—"}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-slate-500">Seller</td>
                    {detailed.map((p) => (
                      <td key={p.id} className="px-3 py-2.5">{p.vendor_name}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-slate-500">Rating</td>
                    {detailed.map((p) => (
                      <td key={p.id} className="px-3 py-2.5">{Number(p.rating_avg || 0).toFixed(1)} ★ ({p.review_count})</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-slate-500">Warranty</td>
                    {detailed.map((p) => (
                      <td key={p.id} className="px-3 py-2.5">{p.warranty || "Standard"}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-slate-500">Dimensions</td>
                    {detailed.map((p) => (
                      <td key={p.id} className="px-3 py-2.5">{p.dimensions || "—"}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
