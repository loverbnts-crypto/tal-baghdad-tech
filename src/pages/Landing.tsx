import { api } from "@/convex/_generated/api";
import { CMS_DEFAULTS, type CmsSeo } from "@/convex/cmsDefaults";
import { CartProvider } from "@/lib/cart";
import { StorefrontProvider } from "@/lib/storefront";
import {
  mergeStoreConfigs,
  SECTION_RULES,
  type StoreSectionConfig,
} from "@/lib/store-sections";
import { WishlistProvider } from "@/lib/wishlist";
import { useQuery } from "convex/react";
import { motion } from "framer-motion";
import { Laptop, Smartphone } from "lucide-react";
import { useEffect, useMemo } from "react";
import CartDrawer from "@/components/store/CartDrawer";
import Categories from "@/components/store/Categories";
import Contact from "@/components/store/Contact";
import FloatingWhatsApp from "@/components/store/FloatingWhatsApp";
import Footer from "@/components/store/Footer";
import HeroSlider from "@/components/store/HeroSlider";
import Installments from "@/components/store/Installments";
import Navbar from "@/components/store/Navbar";
import BrandGridSection, {
  LAPTOP_BRANDS,
  PHONE_BRANDS,
} from "@/components/store/BrandGridSection";
import RelatedProductSlider from "@/components/store/RelatedProductSlider";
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

  // ONLY two product areas on the homepage: Phones + Computers (حاسبات).
  // Both use the exact same section layout; their configs (visibility,
  // title, count, brands, picks) come from لوحة التحكم via the typed
  // `storeSections` table. Each section is followed by a related slider.
  const phonesCfg = storeSections.find((c) => c.key === "phones");
  const laptopsCfg = storeSections.find((c) => c.key === "laptops");

  useSeo(seo as CmsSeo);

  return (
    <StorefrontProvider>
      <CartProvider>
        <WishlistProvider>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
            className="min-h-screen bg-white text-ink"
          >
            <Navbar />
            <main>
              <HeroSlider />

              {/* Category tiles — fixed premium-store block */}
              <Categories />

              {/* Phones — identical to the Computers section, with phone
                  brands derived dynamically from the database, followed by
                  the related phones slider */}
              {phonesCfg?.enabled && (
                <>
                  <BrandGridSection
                    config={phonesCfg}
                    rule={SECTION_RULES.phones}
                    icon="📱"
                    defaultTitle="الهواتف"
                    defaultSubtitle="أحدث الموديلات من أشهر الماركات العالمية — أصلية 100% مع ضمان رسمي"
                    preferredBrands={PHONE_BRANDS}
                    emptyIcon={Smartphone}
                    tone="mist"
                  />
                  <RelatedProductSlider
                    rule={SECTION_RULES.phones}
                    icon="📱"
                    title="أحدث الهواتف"
                    count={12}
                  />
                </>
              )}

              {/* Computers — centered title + brand chips + one grid,
                  followed by the related computers slider */}
              {laptopsCfg?.enabled && (
                <>
                  <BrandGridSection
                    config={laptopsCfg}
                    rule={SECTION_RULES.laptops}
                    icon="💻"
                    defaultTitle="حاسبات"
                    defaultSubtitle="أحدث الأجهزة من أبرز الشركات العالمية — أداء احترافي وضمان رسمي"
                    preferredBrands={LAPTOP_BRANDS}
                    emptyIcon={Laptop}
                    tone="mist"
                  />
                  <RelatedProductSlider
                    rule={SECTION_RULES.laptops}
                    icon="💻"
                    title="أحدث الحاسبات"
                    count={12}
                  />
                </>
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
        </WishlistProvider>
      </CartProvider>
    </StorefrontProvider>
  );
}
