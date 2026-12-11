import { useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client";
import { pushToast } from "../store/slices/uiSlice";
import { extractErrorMessage } from "../utils/format";

export default function ForgotPasswordPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const requestReset = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/auth/forgot-password/", { email });
      if (res.data.debug_reset_token) {
        setToken(res.data.debug_reset_token);
      }
      dispatch(pushToast({ type: "info", message: res.data.detail }));
      setStep(2);
    } catch (err) {
      dispatch(pushToast({ type: "error", message: extractErrorMessage(err) }));
    }
  };

  const confirmReset = async (e) => {
    e.preventDefault();
    try {
      await api.post("/auth/reset-password/", { email, token, new_password: newPassword });
      dispatch(pushToast({ type: "success", message: "Password reset! Please sign in." }));
      navigate("/login");
    } catch (err) {
      dispatch(pushToast({ type: "error", message: extractErrorMessage(err) }));
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-navy-900">
        <h1 className="font-display text-2xl font-extrabold">Reset Password</h1>
        <p className="mt-1 text-sm text-slate-500">
          {step === 1 ? "Enter your registered email to receive a reset token." : "Enter your reset token and new password."}
        </p>

        {step === 1 ? (
          <form onSubmit={requestReset} className="mt-5 space-y-4">
            <input type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
            <button type="submit" className="w-full rounded-xl bg-electric-600 py-3 text-sm font-bold text-white hover:bg-electric-700">
              Send Reset Token
            </button>
          </form>
        ) : (
          <form onSubmit={confirmReset} className="mt-5 space-y-4">
            <input required placeholder="Reset Token" value={token} onChange={(e) => setToken(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
            <input type="password" required minLength={8} placeholder="New Password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
            <button type="submit" className="w-full rounded-xl bg-electric-600 py-3 text-sm font-bold text-white hover:bg-electric-700">
              Update Password
            </button>
          </form>
        )}

        <Link to="/login" className="mt-5 block text-center text-xs font-semibold text-electric-600 hover:underline">
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
