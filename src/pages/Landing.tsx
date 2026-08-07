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
import { useEffect, useMemo } from "react";
import BrandMarquee from "@/components/store/BrandMarquee";
import CartDrawer from "@/components/store/CartDrawer";
import Categories from "@/components/store/Categories";
import Contact from "@/components/store/Contact";
import FeaturedProducts from "@/components/store/FeaturedProducts";
import FloatingWhatsApp from "@/components/store/FloatingWhatsApp";
import Footer from "@/components/store/Footer";
import HeroSlider from "@/components/store/HeroSlider";
import Installments from "@/components/store/Installments";
import Navbar from "@/components/store/Navbar";
import { OffersSection } from "@/components/store/OffersSection";
import PhonesSection from "@/components/store/PhonesSection";
import RepairServices from "@/components/store/RepairServices";
import { BestSellersRail, NewArrivalsRail } from "@/components/store/SmartRails";
import StatsBand from "@/components/store/StatsBand";
import { ProductRail, StoreGridSection } from "@/components/store/StoreSection";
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

/** Render one store section according to its kind (grid / rail / banner). */
function StoreSectionRenderer({ config }: { config: StoreSectionConfig }) {
  const rule = SECTION_RULES[config.key];
  switch (rule.kind) {
    case "grid":
      // Phones get their own premium section (brands filter + compact cards
      // + compare). The Latest Phones rail still follows right underneath.
      if (config.key === "phones") {
        return (
          <>
            <PhonesSection config={config} rule={rule} />
            <ProductRail
              config={{
                ...config,
                eyebrow: "وصل حديثاً",
                title: "أحدث الهواتف",
                railCount: 10,
              }}
              rule={rule}
              tone="mist"
            />
          </>
        );
      }
      return <StoreGridSection config={config} rule={rule} />;
    case "rail":
      return <ProductRail key={config.key} config={config} rule={rule} />;
    case "banner":
      return <OffersSection key={config.key} config={config} rule={rule} />;
    default:
      return null;
  }
}

/** The three legacy CMS sections — rendered in their admin order. */
function LegacySections() {
  const content = useQuery(api.cms.publicContent);
  const sections =
    content?.homeSections?.sections ?? CMS_DEFAULTS.homeSections.sections;
  return (
    <>
      {sections.map((section) => {
        if (!section.enabled) return null;
        switch (section.key) {
          case "featured":
            return <FeaturedProducts key={section.key} />;
          case "newProducts":
            return <NewArrivalsRail key={section.key} />;
          case "bestSellers":
            return <BestSellersRail key={section.key} />;
          default:
            return null;
        }
      })}
    </>
  );
}

export default function Landing() {
  const content = useQuery(api.cms.publicContent);
  const seo = content?.seo ?? CMS_DEFAULTS.seo;
  const storeSectionsData = useQuery(api.storeSections.publicStoreSections);

  const storeSections = useMemo(
    () => mergeStoreConfigs((storeSectionsData ?? []) as StoreSectionConfig[]),
    [storeSectionsData],
  );

  /* Reference storefront order: hero → brand filter + product grid first,
     then the rest of the store sections keep their admin order below. */
  const phonesSection = useMemo(
    () => storeSections.find((c) => c.key === "phones"),
    [storeSections],
  );
  const otherSections = useMemo(
    () => storeSections.filter((c) => c.key !== "phones"),
    [storeSections],
  );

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

              {/* Phones — brand filter + product grid right after the hero,
                  matching the reference storefront order */}
              {phonesSection && (
                <StoreSectionRenderer key="phones" config={phonesSection} />
              )}

              <StatsBand />
              <BrandMarquee />

              {/* Category tiles — fixed premium-store block */}
              <Categories />

              {/* Remaining admin-managed sections (order, visibility, titles,
                  brands, counts and product picks from لوحة التحكم) */}
              {otherSections.map((cfg) => (
                <StoreSectionRenderer key={cfg.key} config={cfg} />
              ))}

              {/* Legacy CMS sections (featured / new / best sellers) */}
              <LegacySections />

              <Installments />
              <RepairServices />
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
