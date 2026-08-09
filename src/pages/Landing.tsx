import { api } from "@/convex/_generated/api";
import { CMS_DEFAULTS, type CmsSeo } from "@/convex/cmsDefaults";
import { CartProvider } from "@/lib/cart";
import { CompareProvider } from "@/lib/compare";
import { StorefrontProvider } from "@/lib/storefront";
import {
  mergeStoreConfigs,
  SECTION_RULES,
  STORE_SECTION_DEFAULTS,
  type StoreSectionConfig,
} from "@/lib/store-sections";
import { WishlistProvider } from "@/lib/wishlist";
import { useQuery } from "convex/react";
import { motion } from "framer-motion";
import { Headphones, Laptop, Smartphone, Tablet } from "lucide-react";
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

  // FOUR product areas on the homepage — each with the SAME compact tidy
  // design, each driven by its category rule so anything published from
  // لوحة التحكم under that category appears there automatically:
  //  - «الهواتف»              — SECTION_RULES.phones
  //  - «الحاسبات»             — SECTION_RULES.laptops
  //  - «الأجهزة اللوحية»      — SECTION_RULES.tablets
  //  - «الألعاب والإكسسوارات» — SECTION_RULES.accessories
  // Admin config (visibility, title) still comes from لوحة التحكم via the
  // typed `storeSections` table; while CMS data loads we fall back to the
  // built-in default so the section never silently disappears.
  const phonesCfg =
    storeSections.find((c) => c.key === "phones") ??
    STORE_SECTION_DEFAULTS.find((c) => c.key === "phones");
  const laptopsCfg =
    storeSections.find((c) => c.key === "laptops") ??
    STORE_SECTION_DEFAULTS.find((c) => c.key === "laptops");
  const tabletsCfg =
    storeSections.find((c) => c.key === "tablets") ??
    STORE_SECTION_DEFAULTS.find((c) => c.key === "tablets");
  const accessoriesCfg =
    storeSections.find((c) => c.key === "accessories") ??
    STORE_SECTION_DEFAULTS.find((c) => c.key === "accessories");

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

                {/* المنتجات — categories box directly under the hero. */}
                <Categories />

                {/* الهواتف — phones grid with the orange «ننصح به» ribbon
                    on the standout devices. Keeps id="products" so the hero
                    CTAs and category cards that link to #products still land
                    on the main product grid. */}
                {phonesCfg && (
                  <ProductsSection
                    config={phonesCfg}
                    rule={SECTION_RULES.phones}
                    defaultTitle="الهواتف"
                    defaultSubtitle="أحدث الهواتف الذكية الأصلية 100% بضمان رسمي وأفضل الأسعار"
                    emptyIcon={Smartphone}
                    tone="white"
                    sectionId="products"
                  />
                )}

                {/* الحاسبات — laptops / computers, same exact design. */}
                {laptopsCfg && (
                  <ProductsSection
                    config={laptopsCfg}
                    rule={SECTION_RULES.laptops}
                    defaultTitle="الحاسبات"
                    defaultSubtitle="لابتوبات وحواسيب أصلية للعمل والدراسة والألعاب بضمان رسمي"
                    emptyIcon={Laptop}
                    tone="white"
                    sectionId="laptops"
                  />
                )}

                {/* الأجهزة اللوحية — tablets, same exact design. */}
                {tabletsCfg && (
                  <ProductsSection
                    config={tabletsCfg}
                    rule={SECTION_RULES.tablets}
                    defaultTitle="الأجهزة اللوحية"
                    defaultSubtitle="أجهزة لوحية أصلية للمشاهدة والإنتاجية والدراسة بضمان رسمي"
                    emptyIcon={Tablet}
                    tone="white"
                    sectionId="tablets"
                  />
                )}

                {/* الألعاب والإكسسوارات — the same exact tidy section; fills up
                    automatically once gaming / accessories are added to the store. */}
                {accessoriesCfg && (
                  <ProductsSection
                    config={accessoriesCfg}
                    rule={SECTION_RULES.accessories}
                    defaultTitle="الألعاب والإكسسوارات"
                    defaultSubtitle="أجهزة ألعاب، سماعات، شواحن وإكسسوارات أصلية تناسب جهازك"
                    emptyIcon={Headphones}
                    tone="white"
                    sectionId="accessories"
                  />
                )}

                {/* Below-the-fold blocks are wrapped in cv-section so the
                    browser skips painting them until scrolled near — the
                    page above the fold renders (and stays responsive)
                    dramatically faster. Scroll behaviour is unchanged. */}
                <div className="cv-section">
                  <Installments />
                </div>
                <div className="cv-section">
                  <WhyUs />
                </div>
                <div className="cv-section">
                  <Testimonials />
                </div>
                <div className="cv-section">
                  <Contact />
                </div>
              </main>
              <div className="cv-section">
                <Footer />
              </div>
              <CartDrawer />
              <FloatingWhatsApp />
            </motion.div>
          </CompareProvider>
        </WishlistProvider>
      </CartProvider>
    </StorefrontProvider>
  );
}
