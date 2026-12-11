import {
  ChevronDown,
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Package,
  Search,
  ShoppingCart,
  Store,
  Sun,
  User,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import api from "../../api/client";
import { logoutUser } from "../../store/slices/authSlice";
import { resetCartState } from "../../store/slices/cartSlice";
import { toggleDarkMode } from "../../store/slices/uiSlice";
import { resetWishlist } from "../../store/slices/wishlistSlice";
import { FALLBACK_PRODUCT_IMAGE, formatCurrency } from "../../utils/format";
import NexTradeLogo from "../ui/NexTradeLogo";

export default function Navbar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useSelector((s) => s.auth);
  const { item_count } = useSelector((s) => s.cart);
  const wishlistCount = useSelector((s) => s.wishlist.count);
  const darkMode = useSelector((s) => s.ui.darkMode);

  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const searchRef = useRef(null);

  useEffect(() => {
    api
      .get("/categories/?tree=true")
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (query.trim().length >= 2) {
        api
          .get(`/products/autocomplete/?q=${encodeURIComponent(query.trim())}`)
          .then((res) => {
            setSuggestions(res.data || []);
            setShowSuggestions(true);
          })
          .catch(() => setSuggestions([]));
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setShowSuggestions(false);
    navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  const handleLogout = async () => {
    await dispatch(logoutUser());
    dispatch(resetCartState());
    dispatch(resetWishlist());
    setShowUserMenu(false);
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 nt-glass dark:border-slate-800 dark:bg-navy-950/95">
      {/* Announcement Bar */}
      <div className="bg-gradient-to-r from-navy-950 via-electric-700 to-violetaccent-700 px-4 py-1.5 text-center text-xs font-medium text-white">
        Enterprise Flash Week: Free Shipping above ₹99 &amp; 15% Off with code{" "}
        <span className="rounded bg-white/15 px-1.5 py-0.5 font-bold tracking-wider">WELCOME15</span>
      </div>

      {/* Main Nav */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileMenu((m) => !m)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-navy-800"
            aria-label="Toggle Menu"
          >
            {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link to="/" className="shrink-0">
            <NexTradeLogo />
          </Link>
        </div>

        {/* Search Autocomplete */}
        <div ref={searchRef} className="relative hidden flex-1 max-w-xl md:block">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center">
            <Search className="absolute left-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products, brands, SKUs, categories..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-20 text-sm outline-none transition focus:border-electric-500 focus:bg-white dark:border-slate-700 dark:bg-navy-900 dark:text-white"
            />
            <button
              type="submit"
              className="absolute right-1.5 rounded-lg bg-electric-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-electric-700"
            >
              Search
            </button>
          </form>

          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-navy-900">
              {suggestions.map((p) => (
                <Link
                  key={p.id}
                  to={`/products/${p.slug}`}
                  onClick={() => setShowSuggestions(false)}
                  className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-navy-800"
                >
                  <img
                    src={p.primary_image || FALLBACK_PRODUCT_IMAGE}
                    alt={p.name}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                    }}
                    className="h-10 w-10 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-navy-900 dark:text-white">{p.name}</p>
                    <p className="text-xs text-slate-500">{p.category_name} · {p.vendor_name}</p>
                  </div>
                  <span className="text-sm font-bold text-electric-600">
                    {formatCurrency(p.effective_price)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => dispatch(toggleDarkMode())}
            className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-navy-800"
            title="Toggle Dark Mode"
          >
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>

          <Link
            to="/wishlist"
            className="relative rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-navy-800"
            title="Wishlist"
          >
            <Heart className="h-4 w-4" />
            {wishlistCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-violetaccent-600 px-1 text-[10px] font-bold text-white">
                {wishlistCount}
              </span>
            )}
          </Link>

          <Link
            to="/cart"
            className="relative inline-flex items-center gap-2 rounded-xl bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-electric-600 dark:bg-electric-600 dark:hover:bg-electric-500"
          >
            <ShoppingCart className="h-4 w-4" />
            <span className="hidden sm:inline">Cart</span>
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white/20 px-1.5 text-[11px] font-bold">
              {item_count || 0}
            </span>
          </Link>

          {isAuthenticated && user ? (
            <div className="relative">
              <button
                onClick={() => setShowUserMenu((s) => !s)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-navy-800"
              >
                <User className="h-4 w-4 text-electric-600" />
                <span className="hidden sm:inline max-w-[100px] truncate">{user.first_name || user.username}</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1.5 shadow-2xl dark:border-slate-700 dark:bg-navy-900">
                  <div className="border-b border-slate-100 px-4 py-2 dark:border-slate-800">
                    <p className="truncate text-xs font-bold text-navy-900 dark:text-white">{user.email}</p>
                    <span className="text-[11px] font-semibold text-electric-600">{user.role}</span>
                  </div>
                  <Link to="/profile" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2.5 px-4 py-2 text-xs hover:bg-slate-50 dark:hover:bg-navy-800">
                    <User className="h-3.5 w-3.5" /> My Profile
                  </Link>
                  <Link to="/addresses" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2.5 px-4 py-2 text-xs hover:bg-slate-50 dark:hover:bg-navy-800">
                    <MapPin className="h-3.5 w-3.5" /> Address Book
                  </Link>
                  <Link to="/orders" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2.5 px-4 py-2 text-xs hover:bg-slate-50 dark:hover:bg-navy-800">
                    <Package className="h-3.5 w-3.5" /> Order History
                  </Link>
                  {(user.role === "VENDOR" || user.vendor_status) && (
                    <Link to="/vendor/dashboard" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-violetaccent-600 hover:bg-slate-50 dark:hover:bg-navy-800">
                      <Store className="h-3.5 w-3.5" /> Vendor Portal
                    </Link>
                  )}
                  {user.role === "ADMIN" && (
                    <Link to="/admin/dashboard" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-electric-600 hover:bg-slate-50 dark:hover:bg-navy-800">
                      <LayoutDashboard className="h-3.5 w-3.5" /> Admin Portal
                    </Link>
                  )}
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 border-t border-slate-100 px-4 py-2 text-left text-xs text-rose-600 hover:bg-rose-50 dark:border-slate-800 dark:hover:bg-rose-950/30"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold hover:border-electric-500 hover:text-electric-600 dark:border-slate-700"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>

      {/* Category & Quick Links Bar */}
      <nav className="hidden border-t border-slate-100 bg-slate-50/70 lg:block dark:border-slate-800/80 dark:bg-navy-900/60">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-2 text-xs font-medium">
          <div className="flex items-center gap-5 overflow-x-auto">
            <Link to="/products" className="font-semibold text-electric-600 hover:underline">
              All Products
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className="whitespace-nowrap text-slate-600 hover:text-electric-600 dark:text-slate-300"
              >
                {cat.name}
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <Link to="/vendor/register" className="text-violetaccent-600 font-semibold hover:underline">
              Sell on NEXTRADE
            </Link>
            <Link to="/faq" className="text-slate-500 hover:text-navy-900 dark:text-slate-400">
              Help &amp; FAQ
            </Link>
          </div>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenu && (
        <div className="border-t border-slate-200 bg-white p-4 lg:hidden dark:border-slate-800 dark:bg-navy-900">
          <form onSubmit={handleSearchSubmit} className="mb-3 flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products..."
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-800"
            />
            <button className="rounded-xl bg-electric-600 px-4 py-2 text-xs font-semibold text-white">
              Go
            </button>
          </form>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <Link to="/products" onClick={() => setMobileMenu(false)} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-navy-800">All Products</Link>
            {categories.map((c) => (
              <Link key={c.id} to={`/category/${c.slug}`} onClick={() => setMobileMenu(false)} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-navy-800">
                {c.name}
              </Link>
            ))}
            <Link to="/vendor/register" onClick={() => setMobileMenu(false)} className="rounded-lg p-2 font-semibold text-violetaccent-600">Sell on NEXTRADE</Link>
            <Link to="/orders" onClick={() => setMobileMenu(false)} className="rounded-lg p-2">My Orders</Link>
          </div>
        </div>
      )}
    </header>
  );
}
