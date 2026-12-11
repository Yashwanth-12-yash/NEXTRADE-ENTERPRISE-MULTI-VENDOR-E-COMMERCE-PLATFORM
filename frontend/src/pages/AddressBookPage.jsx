import { Check, MapPin, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { pushToast } from "../store/slices/uiSlice";
import { extractErrorMessage } from "../utils/format";

export default function AddressBookPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isAuthenticated } = useSelector((s) => s.auth);
  const [addresses, setAddresses] = useState([]);
  const [form, setForm] = useState({
    label: "Home",
    full_name: "",
    phone: "",
    address_line1: "",
    address_line2: "",
    city: "",
    state: "",
    postal_code: "",
    country: "India",
    is_default: false,
  });

  const load = () => {
    api.get("/users/addresses/").then((r) => setAddresses(r.data.results || r.data || []));
  };

  useEffect(() => {
    if (!isAuthenticated) return navigate("/login");
    load();
  }, [isAuthenticated, navigate]);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await api.post("/users/addresses/", form);
      dispatch(pushToast({ type: "success", message: "Address saved!" }));
      setForm({ label: "Home", full_name: "", phone: "", address_line1: "", address_line2: "", city: "", state: "", postal_code: "", country: "India", is_default: false });
      load();
    } catch (err) {
      dispatch(pushToast({ type: "error", message: extractErrorMessage(err) }));
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold">Address Book</h1>

      <div className="grid gap-4 sm:grid-cols-2">
        {addresses.map((a) => (
          <div key={a.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-xs font-bold uppercase text-electric-600">
                <MapPin className="h-3.5 w-3.5" /> {a.label}
              </span>
              {a.is_default ? (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">Default</span>
              ) : (
                <button
                  onClick={async () => {
                    await api.post(`/users/addresses/${a.id}/set-default/`);
                    load();
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-electric-600 hover:underline"
                >
                  <Check className="h-3 w-3" /> Set Default
                </button>
              )}
            </div>
            <p className="mt-2 font-bold">{a.full_name}</p>
            <p className="text-sm text-slate-600 dark:text-slate-300">{a.address_line1} {a.address_line2}</p>
            <p className="text-sm text-slate-600 dark:text-slate-300">{a.city}, {a.state} {a.postal_code}</p>
            <p className="mt-1 text-xs text-slate-500">{a.phone}</p>
            <button
              onClick={async () => {
                await api.delete(`/users/addresses/${a.id}/`);
                load();
              }}
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={handleAdd} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <Plus className="h-5 w-5 text-electric-600" /> Add New Address
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input required placeholder="Label (Home / Work)" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input required placeholder="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input required placeholder="Postal Code" value={form.postal_code} onChange={(e) => setForm({ ...form, postal_code: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input required placeholder="Address Line 1" value={form.address_line1} onChange={(e) => setForm({ ...form, address_line1: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input required placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
        </div>
        <button type="submit" className="rounded-xl bg-electric-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-electric-700">
          Save Address
        </button>
      </form>
    </div>
  );
}
