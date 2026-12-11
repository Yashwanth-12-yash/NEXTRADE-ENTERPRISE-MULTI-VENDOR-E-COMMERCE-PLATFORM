import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import NexTradeLogo from "../components/ui/NexTradeLogo";
import { registerUser } from "../store/slices/authSlice";
import { pushToast } from "../store/slices/uiSlice";

export default function RegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error } = useSelector((s) => s.auth);
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    username: "",
    email: "",
    phone: "",
    password: "",
    password_confirm: "",
    role: "CUSTOMER",
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await dispatch(registerUser(form));
    if (registerUser.fulfilled.match(res)) {
      dispatch(pushToast({ type: "success", message: "Account created successfully!" }));
      navigate(form.role === "VENDOR" ? "/vendor/register" : "/");
    }
  };

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-lg items-center px-4 py-12">
      <div className="w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-navy-900">
        <div className="mb-6 text-center">
          <NexTradeLogo size="lg" />
          <h1 className="mt-4 font-display text-2xl font-extrabold">Create Your Account</h1>
          <p className="mt-1 text-sm text-slate-500">Join NEXTRADE as a Shopper or Verified Seller</p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid gap-3.5 sm:grid-cols-2">
          <input required placeholder="First Name" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input required placeholder="Last Name" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input required placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input type="email" required placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input type="password" required minLength={8} placeholder="Password (min 8 chars)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input type="password" required minLength={8} placeholder="Confirm Password" value={form.password_confirm} onChange={(e) => setForm({ ...form, password_confirm: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Account Type</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800">
              <option value="CUSTOMER">Customer Account</option>
              <option value="VENDOR">Seller / Vendor Account</option>
            </select>
          </div>

          <button type="submit" disabled={loading} className="sm:col-span-2 rounded-xl bg-electric-600 py-3 text-sm font-bold text-white hover:bg-electric-700">
            {loading ? "Creating Account..." : "Create Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link to="/login" className="font-bold text-electric-600 hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
