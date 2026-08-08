import { api } from "@/convex/_generated/api";
import { CMS_DEFAULTS, type CmsSeo } from "@/convex/cmsDefaults";
import { CartProvider } from "@/lib/cart";
import { CompareProvider } from "@/lib/compare";
import { StorefrontProvider } from "@/lib/storefront";
import {
  ALL_PRODUCTS_RULE,
  mergeStoreConfigs,
  STORE_SECTION_DEFAULTS,
  type StoreSectionConfig,
} from "@/lib/store-sections";
import { WishlistProvider } from "@/lib/wishlist";
import { useQuery } from "convex/react";
import { motion } from "framer-motion";
import { Smartphone } from "lucide-react";
import { useEffect, useMemo } from "react";
import CartDrawer from "@/components/store/CartDrawer";
import Categories from "@/components/store/Categories";
import Contact from "@/components/store/Contact";
import FloatingWhatsApp from "@/components/store/FloatingWhatsApp";
import Footer from "@/components/store/Footer";
import HeroSlider from "@/components/store/HeroSlider";
import Installments from "@/components/store/Installments";
import Navbar from "@/components/store/Navbar";
import ProductsSection from "@/components/store/ProductsSection";
import Recommended from "@/components/Recommended";
import Testimonials from "@/components/store/Testimonials";
import WhyUs from "@/components/store/WhyUs";

/** Keep the document <head> in sync with the CMS SEO section. */
function useSeo(seo: CmsSeo) {
  useEffect(() => {
    document.title = seo.metaTitle || CMS_DEFAULTS.seo.metaTitle;

    const setMeta = (attr: "name" | "property", key: string, val: string) => {
      if (!val) return;
      let el = document.head.querySelector<HTMLMetaElement>(
        `meta[${attr}="${key}"]`,
      );
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute("content", val);
    };

    setMeta("name", "description", seo.metaDescription);
    setMeta("name", "keywords", seo.keywords);
    if (seo.ogImage?.url) setMeta("property", "og:image", seo.ogImage.url);

    return () => {
      /* meta tags persist — next update overwrites them */
    };
  }, [seo]);
}

export default function Landing() {
  const content = useQuery(api.cms.publicContent);
  const seo = content?.seo ?? CMS_DEFAULTS.seo;
  const storeSectionsData = useQuery(api.storeSections.publicStoreSections);

  const storeSections = useMemo(
    () => mergeStoreConfigs((storeSectionsData ?? []) as StoreSectionConfig[]),
    [storeSectionsData],
  );

  // ONE homepage product area: "المنتجات" — shows EVERY uploaded product
  // (phones, laptops, accessories, anything) via the match-all rule, with
  // dynamic brand circles + a single compact grid. The admin's config
  // (visibility, title) still comes from لوحة التحكم via the typed
  // `storeSections` table; while CMS data loads we fall back to the
  // built-in default so the section never silently disappears.
  const phonesCfg =
    storeSections.find((c) => c.key === "phones") ??
    STORE_SECTION_DEFAULTS.find((c) => c.key === "phones");

  useSeo(seo as CmsSeo);

  return (
    <StorefrontProvider>
      <CartProvider>
        <WishlistProvider>
          <CompareProvider>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
              className="min-h-screen bg-white text-ink"
            >
              <Navbar />
              <main>
                <HeroSlider />

                {/* كل ما تحتاجه تحت سقف واحد — categories box directly under
                    the hero, before the products grid. */}
                <Categories />

                {/* موصى به — small slider of the top-rated / featured devices */}
                <Recommended />

                {/* The ONE products section — heading → dynamic brand circles
                    → one compact grid showing every uploaded product. No
                    rails, no duplicated product areas. */}
                {phonesCfg && (
                  <ProductsSection
                    config={phonesCfg}
                    rule={ALL_PRODUCTS_RULE}
                    defaultTitle="المنتجات"
                    defaultSubtitle="كل منتجاتنا الأصلية في مكان واحد — هواتف، لابتوبات، أجهزة ألعاب وإكسسوارات بضمان رسمي وأفضل الأسعار"
                    emptyIcon={Smartphone}
                    tone="white"
                  />
                )}

                <Installments />
                <WhyUs />
                <Testimonials />
                <Contact />
              </main>
              <Footer />
              <CartDrawer />
              <FloatingWhatsApp />
            </motion.div>
          </CompareProvider>
        </WishlistProvider>
      </CartProvider>
    </StorefrontProvider>
  );
}
