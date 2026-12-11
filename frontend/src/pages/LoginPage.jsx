import { Lock, Mail } from "lucide-react";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import NexTradeLogo from "../components/ui/NexTradeLogo";
import { loginUser } from "../store/slices/authSlice";
import { fetchCart } from "../store/slices/cartSlice";
import { pushToast } from "../store/slices/uiSlice";
import { fetchWishlist } from "../store/slices/wishlistSlice";

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error } = useSelector((s) => s.auth);
  const [form, setForm] = useState({ email: "", password: "" });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await dispatch(loginUser(form));
    if (loginUser.fulfilled.match(res)) {
      dispatch(fetchCart());
      dispatch(fetchWishlist());
      dispatch(pushToast({ type: "success", message: `Welcome back, ${res.payload.username}!` }));
      if (res.payload.role === "ADMIN") navigate("/admin/dashboard");
      else if (res.payload.role === "VENDOR") navigate("/vendor/dashboard");
      else navigate("/");
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-navy-900">
        <div className="mb-6 text-center">
          <NexTradeLogo size="lg" />
          <h1 className="mt-4 font-display text-2xl font-extrabold">Sign in to NEXTRADE</h1>
          <p className="mt-1 text-sm text-slate-500">Access orders, wishlist, or seller portal</p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Email</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-electric-500 dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-bold uppercase text-slate-500">Password</label>
              <Link to="/forgot-password" className="text-xs font-semibold text-electric-600 hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-electric-500 dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-electric-600 py-3 text-sm font-bold text-white hover:bg-electric-700 disabled:opacity-50"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          New to NEXTRADE?{" "}
          <Link to="/register" className="font-bold text-electric-600 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
