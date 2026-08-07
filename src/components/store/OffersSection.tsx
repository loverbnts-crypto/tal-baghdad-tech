import { api } from "@/convex/_generated/api";
import type { SectionRule, StoreSectionConfig } from "@/lib/store-sections";
import { useQuery } from "convex/react";
import { FadeUp, SectionHeading } from "./Section";
import HomeBanners from "./HomeBanners";

/**
 * العروض — a full section with a heading, powered by the CMS banner
 * slider (HomeBanners). Fully managed from the admin: banner images,
 * titles, scheduling and order are all editable in لوحة التحكم.
 * Hides itself when no active banners are scheduled.
 */
export function OffersSection({
  config,
  rule,
}: {
  config: StoreSectionConfig;
  rule: SectionRule;
}) {
  const banners = useQuery(api.cms.publicBanners);
  const count = (banners ?? []).length;

  if (!config.enabled) return null;
  if (banners !== undefined && count === 0) return null;

  return (
    <section id="offers" className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={config.eyebrow ?? rule.eyebrow}
          title={
            <>
              {config.title ?? rule.title}{" "}
              <span className="text-brand-gold-grad">خصومات حصرية</span>
            </>
          }
          subtitle="عروض موسمية وخصومات على أحدث الأجهزة — لفترة محدودة وكميات محدودة."
        />
        <FadeUp>
          <HomeBanners />
        </FadeUp>
      </div>
    </section>
  );
}
