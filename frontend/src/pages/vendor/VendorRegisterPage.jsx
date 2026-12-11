import { Store } from "lucide-react";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import api from "../../api/client";
import { fetchCurrentUser } from "../../store/slices/authSlice";
import { pushToast } from "../../store/slices/uiSlice";
import { extractErrorMessage } from "../../utils/format";

export default function VendorRegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useSelector((s) => s.auth);
  const [form, setForm] = useState({
    business_name: "",
    business_email: user?.email || "",
    business_phone: user?.phone || "",
    business_address: "",
    city: "",
    state: "",
    country: "India",
    business_description: "",
    tax_id: "",
  });
  const [docFile, setDocFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Store className="mx-auto h-12 w-12 text-violetaccent-600" />
        <h1 className="mt-4 font-display text-2xl font-extrabold">Sell on NEXTRADE</h1>
        <p className="mt-2 text-sm text-slate-500">Sign in or register a seller account to submit your business application.</p>
        <div className="mt-6 flex justify-center gap-3">
          <button onClick={() => navigate("/login")} className="rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-bold text-white">Sign In</button>
          <button onClick={() => navigate("/register")} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold">Register</button>
        </div>
      </div>
    );
  }

  if (user?.vendor_status) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Store className="mx-auto h-12 w-12 text-electric-600" />
        <h1 className="mt-4 font-display text-2xl font-extrabold">Vendor Application: {user.vendor_status}</h1>
        <p className="mt-2 text-sm text-slate-500">You already have a vendor profile associated with this account.</p>
        <button onClick={() => navigate("/vendor/dashboard")} className="mt-6 rounded-xl bg-electric-600 px-6 py-3 text-sm font-bold text-white">
          Open Vendor Portal
        </button>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (docFile) fd.append("verification_document", docFile);
      await api.post("/vendors/register/", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      await dispatch(fetchCurrentUser());
      dispatch(pushToast({ type: "success", message: "Vendor application submitted for Admin review!" }));
      navigate("/vendor/dashboard");
    } catch (err) {
      dispatch(pushToast({ type: "error", message: extractErrorMessage(err) }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-navy-900">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violetaccent-600 text-white">
            <Store className="h-6 w-6" />
          </span>
          <div>
            <h1 className="font-display text-2xl font-extrabold">Vendor Store Application</h1>
            <p className="text-xs text-slate-500">Submit your business details for marketplace verification</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <input required placeholder="Business / Store Name" value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input required type="email" placeholder="Business Email" value={form.business_email} onChange={(e) => setForm({ ...form, business_email: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input required placeholder="Business Phone" value={form.business_phone} onChange={(e) => setForm({ ...form, business_phone: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input required placeholder="Business Address" value={form.business_address} onChange={(e) => setForm({ ...form, business_address: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input required placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input placeholder="Tax ID / GSTIN" value={form.tax_id} onChange={(e) => setForm({ ...form, tax_id: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <div>
            <label className="block text-xs font-semibold text-slate-500">Verification Document (PDF/Image)</label>
            <input type="file" onChange={(e) => setDocFile(e.target.files?.[0] || null)} className="mt-1 text-xs" />
          </div>
          <textarea required rows={3} placeholder="Describe your catalog & fulfillment capability..." value={form.business_description} onChange={(e) => setForm({ ...form, business_description: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <button type="submit" disabled={submitting} className="sm:col-span-2 rounded-xl bg-violetaccent-600 py-3 text-sm font-bold text-white hover:bg-violetaccent-700">
            {submitting ? "Submitting Application..." : "Submit Vendor Application"}
          </button>
        </form>
      </div>
    </div>
  );
}
