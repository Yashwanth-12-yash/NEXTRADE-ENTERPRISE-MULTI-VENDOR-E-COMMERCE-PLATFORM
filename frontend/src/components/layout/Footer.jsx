import { ShieldCheck, Truck } from "lucide-react";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { pushToast } from "../../store/slices/uiSlice";
import NexTradeLogo from "../ui/NexTradeLogo";

export default function Footer() {
  const [email, setEmail] = useState("");
  const dispatch = useDispatch();

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    dispatch(pushToast({ type: "success", message: `Subscribed ${email} to NEXTRADE updates!` }));
    setEmail("");
  };

  return (
    <footer className="mt-16 border-t border-slate-800 bg-navy-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <NexTradeLogo light />
            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              Enterprise multi-vendor marketplace connecting verified global brands and independent sellers with intelligent shopping experiences.
            </p>
            <div className="mt-5 flex items-center gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-electric-500" /> Escrow Verified</span>
              <span className="inline-flex items-center gap-1.5"><Truck className="h-4 w-4 text-violetaccent-500" /> Fast Dispatch</span>
            </div>
          </div>

          <div>
            <h4 className="mb-3 text-sm font-bold text-white">Marketplace</h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><Link to="/products" className="hover:text-white">All Products</Link></li>
              <li><Link to="/category/electronics" className="hover:text-white">Electronics</Link></li>
              <li><Link to="/category/fashion" className="hover:text-white">Fashion</Link></li>
              <li><Link to="/category/home-living" className="hover:text-white">Home &amp; Living</Link></li>
              <li><Link to="/vendor/register" className="text-electric-400 hover:text-electric-300">Become a Vendor</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-sm font-bold text-white">Company &amp; Support</h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><Link to="/about" className="hover:text-white">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-white">Contact Us</Link></li>
              <li><Link to="/faq" className="hover:text-white">FAQ</Link></li>
              <li><Link to="/privacy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white">Terms &amp; Conditions</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-sm font-bold text-white">Enterprise Newsletter</h4>
            <p className="text-xs text-slate-400">
              Get flash sale drops, exclusive coupons, and new seller spotlights.
            </p>
            <form onSubmit={handleSubscribe} className="mt-3 flex gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-xl border border-slate-700 bg-navy-900 px-3 py-2 text-xs text-white outline-none focus:border-electric-500"
              />
              <button
                type="submit"
                className="rounded-xl bg-electric-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-electric-500"
              >
                Join
              </button>
            </form>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-800/80 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} NEXTRADE Enterprise Marketplace. All rights reserved.</p>
          <p>Built with Django REST Framework, MySQL 8.0 &amp; React</p>
        </div>
      </div>
    </footer>
  );
}
