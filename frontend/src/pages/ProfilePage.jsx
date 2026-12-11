import { Camera, KeyRound, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { fetchCurrentUser, logoutUser, setUser } from "../store/slices/authSlice";
import { pushToast } from "../store/slices/uiSlice";
import { extractErrorMessage } from "../utils/format";

export default function ProfilePage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useSelector((s) => s.auth);

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    phone: "",
    gender: "",
    newsletter_subscribed: false,
  });
  const [imageFile, setImageFile] = useState(null);
  const [pwdForm, setPwdForm] = useState({ old_password: "", new_password: "" });

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    dispatch(fetchCurrentUser());
  }, [dispatch, isAuthenticated, navigate]);

  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name || "",
        last_name: user.last_name || "",
        phone: user.phone || "",
        gender: user.customer_profile?.gender || "",
        newsletter_subscribed: Boolean(user.customer_profile?.newsletter_subscribed),
      });
    }
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    if (imageFile) fd.append("profile_image", imageFile);
    try {
      const res = await api.patch("/users/me/", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      dispatch(setUser(res.data));
      dispatch(pushToast({ type: "success", message: "Profile updated!" }));
    } catch (err) {
      dispatch(pushToast({ type: "error", message: extractErrorMessage(err) }));
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await api.post("/auth/change-password/", pwdForm);
      setPwdForm({ old_password: "", new_password: "" });
      dispatch(pushToast({ type: "success", message: "Password changed successfully!" }));
    } catch (err) {
      dispatch(pushToast({ type: "error", message: extractErrorMessage(err) }));
    }
  };

  const handleDeactivate = async () => {
    if (!window.confirm("Deactivate your NEXTRADE account?")) return;
    await api.delete("/users/me/");
    await dispatch(logoutUser());
    navigate("/");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold">Account &amp; Profile Settings</h1>

      <form onSubmit={handleSaveProfile} className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-electric-600/15 text-xl font-bold text-electric-600">
            {user?.customer_profile?.profile_image ? (
              <img src={user.customer_profile.profile_image} alt="" className="h-full w-full object-cover" />
            ) : (
              (user?.username?.[0] || "N").toUpperCase()
            )}
          </div>
          <div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700">
              <Camera className="h-4 w-4" /> Upload Photo
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
            </label>
            <p className="mt-1 text-xs text-slate-400">{imageFile ? imageFile.name : user?.email}</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <input placeholder="First Name" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input placeholder="Last Name" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800">
            <option value="">Prefer not to say</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.newsletter_subscribed} onChange={(e) => setForm({ ...form, newsletter_subscribed: e.target.checked })} className="accent-electric-600" />
          Receive personalized deals &amp; flash sale alerts
        </label>

        <button type="submit" className="rounded-xl bg-electric-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-electric-700">
          Save Profile
        </button>
      </form>

      <form onSubmit={handleChangePassword} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <KeyRound className="h-5 w-5 text-electric-600" /> Change Password
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <input type="password" required placeholder="Current Password" value={pwdForm.old_password} onChange={(e) => setPwdForm({ ...pwdForm, old_password: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input type="password" required minLength={8} placeholder="New Password (8+ chars)" value={pwdForm.new_password} onChange={(e) => setPwdForm({ ...pwdForm, new_password: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
        </div>
        <button type="submit" className="rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-electric-600">
          Update Password
        </button>
      </form>

      <div className="flex items-center justify-between rounded-3xl border border-rose-200 bg-rose-50/50 p-6 dark:border-rose-900/40 dark:bg-rose-950/20">
        <div className="flex items-center gap-3">
          <ShieldAlert className="h-5 w-5 text-rose-600" />
          <div>
            <p className="text-sm font-bold text-rose-700 dark:text-rose-400">Deactivate Account</p>
            <p className="text-xs text-slate-500">Disable login access while preserving order history records.</p>
          </div>
        </div>
        <button onClick={handleDeactivate} className="rounded-xl border border-rose-500 px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-600 hover:text-white">
          Deactivate
        </button>
      </div>
    </div>
  );
}
