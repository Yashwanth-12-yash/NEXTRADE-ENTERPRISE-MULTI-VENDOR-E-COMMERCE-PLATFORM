import { AnimatePresence, motion } from "framer-motion";
import { Bot, Send, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/client";
import { FALLBACK_PRODUCT_IMAGE, formatCurrency } from "../../utils/format";

export default function AIAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hi! I'm the NEXTRADE Shopping Assistant. Ask me things like 'Find wireless headphones under 30000' or 'Best running shoes'.",
      products: [],
    },
  ]);

  const handleSend = async (e) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setInput("");
    setLoading(true);
    try {
      const res = await api.post("/recommendations/assistant/", { message: q });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: res.data.reply,
          products: res.data.products || [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "I couldn't reach the catalog assistant right now. Try searching from the top bar!",
          products: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 left-5 z-40">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="mb-3 flex h-[480px] w-[350px] sm:w-[390px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-navy-900"
          >
            <div className="flex items-center justify-between bg-gradient-to-r from-navy-950 via-navy-900 to-electric-700 px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-electric-400" />
                <div>
                  <p className="text-sm font-bold">NEXTRADE AI Concierge</p>
                  <p className="text-[11px] text-slate-300">Smart product discovery</p>
                </div>
              </div>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
              {messages.map((m, i) => (
                <div key={i} className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${
                      m.role === "user"
                        ? "bg-electric-600 text-white"
                        : "bg-slate-100 text-slate-800 dark:bg-navy-800 dark:text-slate-100"
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.products?.length > 0 && (
                    <div className="mt-2 grid w-full gap-2">
                      {m.products.slice(0, 3).map((p) => (
                        <Link
                          key={p.id}
                          to={`/products/${p.slug}`}
                          onClick={() => setOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-2 hover:border-electric-500 dark:border-slate-700"
                        >
                          <img
                            src={p.primary_image || FALLBACK_PRODUCT_IMAGE}
                            alt={p.name}
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                            }}
                            className="h-11 w-11 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-navy-900 dark:text-white">
                              {p.name}
                            </p>
                            <p className="text-xs font-bold text-electric-600">
                              {formatCurrency(p.effective_price)}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="text-xs text-slate-400">Searching verified catalog...</div>
              )}
            </div>

            <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-slate-800">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask for products, budget, gifts..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-electric-500 dark:border-slate-700 dark:bg-navy-800"
              />
              <button
                type="submit"
                disabled={loading}
                className="rounded-xl bg-electric-600 p-2 text-white hover:bg-electric-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full bg-gradient-to-r from-navy-950 to-electric-600 px-4 py-3 text-sm font-semibold text-white shadow-xl shadow-electric-600/30 transition hover:scale-105"
      >
        <Bot className="h-4 w-4" />
        <span className="hidden sm:inline">AI Assistant</span>
      </button>
    </div>
  );
}
