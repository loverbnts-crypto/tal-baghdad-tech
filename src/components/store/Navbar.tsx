import { api } from "@/convex/_generated/api";
import { CMS_DEFAULTS, type CmsSettings } from "@/convex/cmsDefaults";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";
import { useStorefront } from "@/lib/storefront";
import { useWishlist } from "@/lib/wishlist";
import { useQuery } from "convex/react";
import {
  Heart,
  Menu,
  Moon,
  Scale,
  Search,
  ShoppingCart,
  Sun,
  User,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const NAV_LINKS: ({ href: string; label: string; page?: boolean })[] = [
  { href: "#home", label: "الرئيسية" },
  { href: "#categories", label: "الأقسام" },
  { href: "#products", label: "المنتجات" },
  { href: "/compare", label: "المقارنة", page: true },
  { href: "/installments", label: "التقسيط", page: true },
  { href: "/repair", label: "الصيانة", page: true },
  { href: "/warranty", label: "الضمان", page: true },
  { href: "#reviews", label: "آراء العملاء" },
  { href: "#contact", label: "تواصل معنا" },
];

const THEME_KEY = "telbaghdad-theme";

/** Night mode (الوضع الليلي) — toggles the `dark` class on <html> and
 *  persists the choice so the whole storefront keeps the theme. */
function useThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(THEME_KEY);
    } catch {
      /* storage unavailable — keep light */
    }
    const isDark = saved === "dark";
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const toggle = useCallback(() => {
    setDark((d) => {
      const next = !d;
      document.documentElement.classList.toggle("dark", next);
      try {
        localStorage.setItem(THEME_KEY, next ? "dark" : "light");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  return { dark, toggle };
}

function Logo({ settings }: { settings: CmsSettings }) {
  const logoUrl = settings.logo?.url || "/logo.png";
  const name = settings.siteName || CMS_DEFAULTS.settings.siteName;
  const tagline = settings.tagline || CMS_DEFAULTS.settings.tagline;
  return (
    <a href="#home" className="group flex items-center gap-2.5">
      <img
        src={logoUrl}
        alt={name}
        className="size-11 shrink-0 rounded-full object-contain shadow-soft ring-1 ring-gold/40 transition-all duration-300 group-hover:scale-105 group-hover:shadow-brand-gold"
      />
      <span className="leading-tight">
        <span className="font-display block text-lg font-extrabold tracking-tight text-brand-deep">
          {name}
        </span>
        <span className="block text-[10px] font-medium tracking-widest text-gold-deep">
          {tagline}
        </span>
      </span>
    </a>
  );
}

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { dark, toggle: toggleTheme } = useThemeToggle();
  const { count: cartCount, openCart } = useCart();
  const { count: wishlistCount } = useWishlist();
  const { searchQuery, setSearchQuery } = useStorefront();
  const { isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const content = useQuery(api.cms.publicContent);
  const settings = content?.settings ?? CMS_DEFAULTS.settings;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const goToAuth = () => navigate("/auth");

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 transition-all duration-300",
        scrolled ? "glass py-2.5 shadow-soft" : "bg-white/90 py-4 backdrop-blur-md",
      )}
    >
      {/* Brand accent line on scroll — red → gold */}
      <div
        className={cn(
          "bg-brand-gold-grad absolute inset-x-0 top-0 h-0.5 origin-center transition-all duration-500",
          scrolled ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
        )}
      />
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo settings={settings} />

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="القائمة الرئيسية">
          {NAV_LINKS.map((link) =>
            link.page ? (
              <Link
                key={link.href}
                to={link.href}
                className="group relative rounded-full px-3.5 py-2 text-sm font-medium text-ink/70 transition-colors hover:text-ink"
              >
                {link.label}
                <span className="absolute inset-x-3.5 -bottom-0.5 h-0.5 origin-center scale-x-0 rounded-full bg-brand-gold-grad transition-transform duration-300 group-hover:scale-x-100" />
              </Link>
            ) : (
              <a
                key={link.href}
                href={link.href}
                className="group relative rounded-full px-3.5 py-2 text-sm font-medium text-ink/70 transition-colors hover:text-ink"
              >
                {link.label}
                <span className="absolute inset-x-3.5 -bottom-0.5 h-0.5 origin-center scale-x-0 rounded-full bg-brand-gold-grad transition-transform duration-300 group-hover:scale-x-100" />
              </a>
            ),
          )}
        </nav>

        <div className="flex items-center gap-2">
          {/* Search — live, filters the storefront grid */}
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              document.querySelector("#products")?.scrollIntoView({ behavior: "smooth" });
            }}
            className="relative hidden xl:block"
          >
            <Search className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-ink/40" />
            <input
              type="search"
              name="q"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن منتج…"
              aria-label="ابحث عن منتج"
              className="w-44 rounded-full border border-ink/10 bg-white py-2.5 pr-10 pl-4 text-sm text-ink shadow-soft transition-all duration-300 outline-none placeholder:text-ink/35 focus:w-56 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
            />
          </form>

          {/* Night / day toggle — القمر للوضع الليلي والشمس للنهاري */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? "التبديل إلى الوضع النهاري" : "التبديل إلى الوضع الليلي"}
            aria-pressed={dark}
            className="relative flex size-10 items-center justify-center rounded-full border border-ink/10 bg-white/80 text-ink transition-all hover:border-gold hover:text-gold-deep hover:shadow-gold active:scale-90"
          >
            {dark ? <Sun className="size-4.5" /> : <Moon className="size-4.5" />}
          </button>

          {/* Compare — dedicated place, always reachable */}
          <button
            type="button"
            onClick={() => navigate("/compare")}
            aria-label="مقارنة المنتجات"
            className="relative flex size-10 items-center justify-center rounded-full border border-ink/10 bg-white/80 text-ink transition-all hover:border-gold hover:text-brand-deep hover:shadow-gold active:scale-90"
          >
            <Scale className="size-4.5" />
          </button>

          {/* Wishlist — real count from Convex, opens the wishlist page */}
          <button
            type="button"
            onClick={() => navigate("/wishlist")}
            aria-label="قائمة المفضلة"
            aria-pressed={wishlistCount > 0}
            className={cn(
              "relative flex size-10 items-center justify-center rounded-full border transition-all active:scale-90",
              wishlistCount > 0
                ? "border-brand bg-brand/10 text-brand-deep shadow-brand"
                : "border-ink/10 bg-white/80 text-ink hover:border-gold hover:text-brand-deep hover:shadow-gold",
            )}
          >
            <Heart
              className={cn(
                "size-4.5 transition-transform duration-300",
                wishlistCount > 0 && "scale-110 fill-brand-deep",
              )}
            />
            {wishlistCount > 0 && (
              <span
                key={wishlistCount}
                className="bg-brand-gold-grad absolute -top-1 -left-1 flex size-5 animate-[pop_0.3s_ease] items-center justify-center rounded-full text-[10px] font-bold text-white shadow-brand-gold"
              >
                {wishlistCount > 9 ? "9+" : wishlistCount}
              </span>
            )}
          </button>

          {/* Cart */}
          <button
            type="button"
            onClick={openCart}
            aria-label="سلة المشتريات"
            className="relative flex size-10 items-center justify-center rounded-full border border-ink/10 bg-white/80 text-ink transition-all hover:border-gold hover:shadow-gold active:scale-90"
          >
            <ShoppingCart className="size-4.5" />
            {cartCount > 0 && (
              <span
                key={cartCount}
                className="bg-brand-gold-grad absolute -top-1 -left-1 flex size-5 animate-[pop_0.3s_ease] items-center justify-center rounded-full text-[10px] font-bold text-white shadow-brand-gold"
              >
                {cartCount > 9 ? "9+" : cartCount}
              </span>
            )}
          </button>

          {/* Auth */}
          {!isLoading && (
            <button
              type="button"
              onClick={goToAuth}
              className="hidden items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-brand active:scale-95 sm:flex"
            >
              <User className="size-4" />
              {isAuthenticated ? "حسابي" : "تسجيل الدخول"}
            </button>
          )}

          {/* Mobile menu trigger */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              asChild
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
            >
              <button
                type="button"
                aria-label="فتح القائمة"
                className="flex size-10 items-center justify-center rounded-full border border-ink/10 bg-white/80 text-ink"
              >
                {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-80 border-none bg-white p-0">
              <SheetTitle className="sr-only">قائمة التنقل</SheetTitle>
              <div className="flex items-center justify-between border-b border-ink/5 p-5">
                <Logo settings={settings} />
              </div>
              <nav className="flex flex-col gap-1 p-4" aria-label="قائمة الجوال">
                {NAV_LINKS.map((link, i) =>
                  link.page ? (
                    <Link
                      key={link.href}
                      to={link.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-between rounded-xl px-4 py-3.5 text-base font-medium text-ink/80 transition-colors hover:bg-brand/10 hover:text-ink"
                    >
                      {link.label}
                      <span className="font-display text-sm font-bold text-brand">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </Link>
                  ) : (
                    <a
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-between rounded-xl px-4 py-3.5 text-base font-medium text-ink/80 transition-colors hover:bg-brand/10 hover:text-ink"
                    >
                      {link.label}
                      <span className="font-display text-sm font-bold text-brand">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </a>
                  ),
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate("/wishlist");
                  }}
                  className="flex items-center justify-between rounded-xl px-4 py-3.5 text-base font-medium text-ink/80 transition-colors hover:bg-brand/10 hover:text-ink"
                >
                  <span className="flex items-center gap-2.5">
                    <Heart
                      className={cn("size-4.5", wishlistCount > 0 && "fill-brand-deep text-brand-deep")}
                    />
                    المفضلة
                  </span>
                  {wishlistCount > 0 && (
                    <span className="flex size-6 items-center justify-center rounded-full bg-brand-gold-grad text-[11px] font-bold text-white">
                      {wishlistCount > 9 ? "9+" : wishlistCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    goToAuth();
                  }}
                  className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3.5 text-base font-semibold text-white transition-colors hover:bg-brand-deep"
                >
                  <User className="size-4" />
                  {isAuthenticated ? "حسابي" : "تسجيل الدخول"}
                </button>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
