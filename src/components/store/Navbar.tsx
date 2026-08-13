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
  Home,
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
import { Link, useLocation, useNavigate } from "react-router";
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

function Logo({ settings, onHome }: { settings: CmsSettings; onHome: () => void }) {
  const logoUrl = settings.logo?.url || "/logo.png";
  const name = settings.siteName || CMS_DEFAULTS.settings.siteName;
  const tagline = settings.tagline || CMS_DEFAULTS.settings.tagline;
  return (
    <button
      type="button"
      onClick={onHome}
      aria-label="العودة إلى الرئيسية"
      className="group flex shrink-0 cursor-pointer items-center gap-4 text-start"
    >
      <img
        src={logoUrl}
        alt={name}
        className="size-14 shrink-0 rounded-full object-contain shadow-soft ring-2 ring-gold/50 transition-all duration-300 group-hover:scale-105 group-hover:shadow-brand-gold"
      />
      {/* Visible gold divider so the wordmark never fuses with the emblem */}
      <span
        aria-hidden="true"
        className="hidden h-12 w-px shrink-0 rounded-full bg-gold/70 sm:block"
      />
      <span className="hidden whitespace-nowrap leading-tight sm:block">
        <span className="font-display block whitespace-nowrap text-xl font-extrabold tracking-tight text-ink">
          {name}
        </span>
        <span className="block whitespace-nowrap text-xs font-semibold tracking-[0.18em] text-gold-deep">
          {tagline}
        </span>
      </span>
    </button>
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
  const location = useLocation();
  const isHome = location.pathname === "/";
  const content = useQuery(api.cms.publicContent);
  const settings = content?.settings ?? CMS_DEFAULTS.settings;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /** Home = the landing page top. From any subpage this navigates to "/";
   *  when already on the landing page it smooth-scrolls to the top. */
  const goHome = useCallback(() => {
    if (location.pathname === "/") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    navigate("/");
  }, [location.pathname, navigate]);

  /** Anchor links (#products, #contact …) only exist on the landing page.
   *  From a subpage we navigate to "/" first and the hash-scroll effect
   *  below lands on the right section once the landing page is mounted. */
  const goToHash = useCallback(
    (hash: string) => {
      if (location.pathname === "/") {
        document.querySelector(hash)?.scrollIntoView({ behavior: "smooth" });
        return;
      }
      navigate(`/${hash}`);
    },
    [location.pathname, navigate],
  );

  /* After a client-side navigation to "/#…" the landing page mounts, then
     this effect smooth-scrolls to the target section (the browser's native
     hash jump would fire before the lazy route has rendered). */
  useEffect(() => {
    if (!location.hash) return;
    const el = document.querySelector(location.hash);
    if (!el) return;
    const timer = window.setTimeout(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [location.pathname, location.hash]);

  /* Account entry respects the auth state: signed-in users go to the
     customer account page (/dashboard), signed-out users to login/register. */
  const goToAccount = () => {
    navigate(isAuthenticated ? "/dashboard" : "/auth");
  };

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 transition-all duration-300",
        /* When scrolled we switch to a near-opaque surface so page content
           (especially the big hero title under the bar) never shows through
           and collides with the company name next to the logo. */
        scrolled
          ? "bg-white/95 py-2.5 shadow-soft backdrop-blur-md"
          : "bg-white/90 py-4 backdrop-blur-md",
      )}
    >
      {/* Brand accent line on scroll — red → gold */}
      <div
        className={cn(
          "bg-brand-gold-grad absolute inset-x-0 top-0 h-0.5 origin-center transition-all duration-500",
          scrolled ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
        )}
      />
      {/* Two explicit zones: the brand block (shrink-0, far right) and the
          navigation (flex-1, uses every remaining pixel). The nav can never
          shrink into or overlap the logo because the logo wrapper never
          shrinks and the nav clips its own overflow if space runs out. */}
      {/* On phones the container uses a tighter gap and side padding so the
          logo emblem + the five action buttons always fit inside 320px with
          no horizontal overflow; from sm: up the approved spacing returns. */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        {/* RIGHT ZONE — brand block (fixed non-shrinking width) */}
        <div className="flex shrink-0 items-center gap-2">
          {!isHome && (
            <button
              type="button"
              onClick={goHome}
              aria-label="العودة إلى الرئيسية"
              className="flex size-10 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white/80 text-ink transition-all hover:border-gold hover:text-brand-deep hover:shadow-gold active:scale-90"
            >
              <Home className="size-4.5" />
            </button>
          )}
          <Logo settings={settings} onHome={goHome} />
        </div>

        {/* NAVIGATION ZONE — fills the remaining width, never touches the logo.
            `justify-content: safe center` centers the links exactly like
            `justify-center` when there is room, but when the nine nowrap
            links are wider than the nav box it falls back to start-alignment
            so the first item (الرئيسية, at the inline-start in RTL) is never
            clipped by the overflow. */}
        <nav
          className="hidden min-w-0 flex-1 items-center gap-0.5 overflow-x-auto lg:flex [justify-content:safe_center] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label="القائمة الرئيسية"
        >
          {NAV_LINKS.map((link) =>
            link.page ? (
              <Link
                key={link.href}
                to={link.href}
                className="group relative rounded-full px-2 py-2 text-[13px] font-medium whitespace-nowrap text-ink/70 transition-colors hover:text-ink"
              >
                {link.label}
                <span className="absolute inset-x-2 -bottom-0.5 h-0.5 origin-center scale-x-0 rounded-full bg-brand-gold-grad transition-transform duration-300 group-hover:scale-x-100" />
              </Link>
            ) : (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => {
                  e.preventDefault();
                  goToHash(link.href);
                }}
                className="group relative rounded-full px-2 py-2 text-[13px] font-medium whitespace-nowrap text-ink/70 transition-colors hover:text-ink"
              >
                {link.label}
                <span className="absolute inset-x-2 -bottom-0.5 h-0.5 origin-center scale-x-0 rounded-full bg-brand-gold-grad transition-transform duration-300 group-hover:scale-x-100" />
              </a>
            ),
          )}
        </nav>

        {/* RIGHT-HAND ACTIONS — fixed width, never squeezed by the nav */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Search — live, filters the storefront grid */}
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              /* With a query the results banner (#search-results) is shown
                 above the filtered sections — scroll straight to it. With an
                 empty query we just scroll to the products grid. */
              const target = searchQuery.trim() ? "#search-results" : "#products";
              document.querySelector(target)?.scrollIntoView({ behavior: "smooth" });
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
              className="w-40 rounded-full border border-ink/10 bg-white py-2.5 pr-10 pl-4 text-sm text-ink shadow-soft transition-all duration-300 outline-none placeholder:text-ink/35 focus:w-52 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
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

          {/* Auth — account entry respects the auth state */}
          {!isLoading && (
            <button
              type="button"
              onClick={goToAccount}
              className="hidden items-center gap-2 rounded-full bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-brand active:scale-95 sm:flex"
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
                <Logo settings={settings} onHome={goHome} />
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
                      onClick={(e) => {
                        e.preventDefault();
                        setMobileOpen(false);
                        goToHash(link.href);
                      }}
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
                    goToAccount();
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
