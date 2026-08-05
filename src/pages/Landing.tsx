import { api } from "@/convex/_generated/api";
import { CMS_DEFAULTS, type CmsSeo } from "@/convex/cmsDefaults";
import { CartProvider } from "@/lib/cart";
import { StorefrontProvider } from "@/lib/storefront";
import { WishlistProvider } from "@/lib/wishlist";
import { useQuery } from "convex/react";
import { motion } from "framer-motion";
import { useEffect } from "react";
import BrandMarquee from "@/components/store/BrandMarquee";
import CartDrawer from "@/components/store/CartDrawer";
import Categories from "@/components/store/Categories";
import Contact from "@/components/store/Contact";
import FeaturedProducts from "@/components/store/FeaturedProducts";
import FloatingWhatsApp from "@/components/store/FloatingWhatsApp";
import Footer from "@/components/store/Footer";
import Hero from "@/components/store/Hero";
import HomeBanners from "@/components/store/HomeBanners";
import Installments from "@/components/store/Installments";
import Navbar from "@/components/store/Navbar";
import RepairServices from "@/components/store/RepairServices";
import {
  BestSellersRail,
  NewArrivalsRail,
  OffersRail,
} from "@/components/store/SmartRails";
import StatsBand from "@/components/store/StatsBand";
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
  const sections =
    content?.homeSections?.sections ?? CMS_DEFAULTS.homeSections.sections;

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
              <Hero />
              <HomeBanners />
              <StatsBand />
              <BrandMarquee />

              {/* CMS-managed homepage sections — order + visibility from Convex */}
              {sections.map((section) => {
                if (!section.enabled) return null;
                switch (section.key) {
                  case "featured":
                    return <FeaturedProducts key={section.key} />;
                  case "categories":
                    return <Categories key={section.key} />;
                  case "newProducts":
                    return <NewArrivalsRail key={section.key} />;
                  case "bestSellers":
                    return <BestSellersRail key={section.key} />;
                  case "offers":
                    return <OffersRail key={section.key} />;
                  default:
                    return null;
                }
              })}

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
