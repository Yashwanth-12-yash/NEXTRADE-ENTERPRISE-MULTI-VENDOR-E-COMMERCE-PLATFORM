import { ChevronDown, Mail, MapPin, Phone, Shield, Sparkles } from "lucide-react";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { pushToast } from "../store/slices/uiSlice";

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6">
      <div className="rounded-3xl bg-gradient-to-br from-navy-950 to-electric-800 p-8 sm:p-12 text-white">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
          <Sparkles className="h-3.5 w-3.5" /> About NEXTRADE
        </span>
        <h1 className="mt-4 font-display text-4xl font-extrabold">
          Enterprise Commerce Infrastructure for Modern Sellers &amp; Buyers
        </h1>
        <p className="mt-3 max-w-2xl text-slate-200">
          NEXTRADE unifies vetted multi-vendor fulfillment, real-time inventory locking, transparent commission accounting, and AI-guided product discovery into a single high-trust marketplace.
        </p>
      </div>
      <div className="grid gap-6 sm:grid-cols-3">
        {[
          { title: "Verified Vendors", desc: "Every seller undergoes admin compliance review before listing inventory." },
          { title: "Split-Order Precision", desc: "Shop multiple vendors in a single cart with per-shipment live tracking." },
          { title: "AI-First Discovery", desc: "Behavioral recommendations, sentiment summaries, and smart catalog search." },
        ].map((card) => (
          <div key={card.title} className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
            <h3 className="font-display text-lg font-bold">{card.title}</h3>
            <p className="mt-2 text-sm text-slate-500">{card.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ContactPage() {
  const dispatch = useDispatch();
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const handleSubmit = (e) => {
    e.preventDefault();
    dispatch(pushToast({ type: "success", message: "Message received! Our enterprise support team will reply within 24 hours." }));
    setForm({ name: "", email: "", message: "" });
  };
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold">Contact Us</h1>
      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
          <h2 className="font-bold text-lg">NEXTRADE Enterprise HQ</h2>
          <p className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><MapPin className="h-4 w-4 text-electric-600" /> Outer Ring Road, Bengaluru 560103, India</p>
          <p className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><Mail className="h-4 w-4 text-electric-600" /> support@nextrade.com</p>
          <p className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><Phone className="h-4 w-4 text-electric-600" /> +91 80 4000 9900</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
          <input required placeholder="Your Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <input required type="email" placeholder="Your Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <textarea required rows={4} placeholder="How can we help?" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800" />
          <button type="submit" className="w-full rounded-xl bg-electric-600 py-3 text-sm font-bold text-white hover:bg-electric-700">Send Message</button>
        </form>
      </div>
    </div>
  );
}

export function FaqPage() {
  const [openIdx, setOpenIdx] = useState(0);
  const faqs = [
    { q: "How do multi-vendor orders work on NEXTRADE?", a: "You can add products from multiple verified sellers into one cart. At checkout, NEXTRADE automatically creates dedicated vendor sub-orders and tracking numbers so each seller fulfills smoothly." },
    { q: "How do I become a seller on NEXTRADE?", a: "Visit the Sell on NEXTRADE page, submit your business details and tax verification, and our Admin team will review and approve your store." },
    { q: "What payment methods are supported?", a: "Cash on Delivery (COD) is always available, and Razorpay online payments (Cards/UPI/NetBanking) are enabled whenever gateway credentials are configured on the server." },
    { q: "How do returns and refunds work?", a: "Delivered orders can submit a return request directly from the Order Details page. Once completed, refunds are tracked transparently in your account." },
  ];
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="mb-6 font-display text-3xl font-extrabold">Frequently Asked Questions</h1>
      <div className="space-y-3">
        {faqs.map((item, idx) => (
          <div key={idx} className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-900">
            <button onClick={() => setOpenIdx(openIdx === idx ? -1 : idx)} className="flex w-full items-center justify-between p-5 text-left font-bold">
              <span>{item.q}</span>
              <ChevronDown className={`h-4 w-4 transition ${openIdx === idx ? "rotate-180" : ""}`} />
            </button>
            {openIdx === idx && <p className="border-t border-slate-100 px-5 py-4 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-300">{item.a}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-12 sm:px-6">
      <h1 className="flex items-center gap-2 font-display text-3xl font-extrabold"><Shield className="h-7 w-7 text-electric-600" /> Privacy Policy</h1>
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        NEXTRADE collects only the account, shipping, and transaction data required to fulfill multi-vendor marketplace orders, prevent fraud, and personalize product recommendations. Passwords are salted and hashed; JWT sessions use rotation and token blacklisting; and payment signatures are verified server-side.
      </p>
      <Link to="/contact" className="inline-block text-sm font-semibold text-electric-600 hover:underline">Contact Data Protection Officer &rarr;</Link>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold">Terms &amp; Conditions</h1>
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        By using NEXTRADE, customers and approved vendors agree to comply with marketplace pricing accuracy, authentic inventory standards, timely order fulfillment, and our return &amp; refund governance policies. All vendor commissions and payouts are reconciled per completed sub-order.
      </p>
    </div>
  );
}
