import { api } from "@/convex/_generated/api";
import { CMS_DEFAULTS } from "@/convex/cmsDefaults";
import { cn } from "@/lib/utils";
import { useQuery } from "convex/react";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";

export default function HomeBanners() {
  const banners = useQuery(api.cms.publicBanners);
  const content = useQuery(api.cms.publicContent);
  const settings = content?.settings ?? CMS_DEFAULTS.settings;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const list = banners ?? [];
  const count = list.length;

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % count);
    }, 5000);
    return () => clearInterval(timer);
  }, [count, paused]);

  if (count === 0) return null;

  const safe = Math.min(index, count - 1);
  const banner = list[safe];
  const primary = settings.primaryColor || "#c62828";
  const secondary = settings.secondaryColor || "#d4af37";

  const style = {
    "--cms-primary": primary,
    "--cms-secondary": secondary,
  } as CSSProperties;

  const contentNode = (
    <>
      <p
        className="font-display text-2xl font-black leading-tight text-white drop-shadow-sm sm:text-4xl"
        style={{ textShadow: "0 2px 14px rgb(0 0 0 / 0.25)" }}
      >
        {banner.title}
      </p>
      {banner.subtitle && (
        <p className="mt-2 max-w-lg text-sm font-medium text-white/85 sm:text-base">
          {banner.subtitle}
        </p>
      )}
      {banner.link && (
        <span className="btn-shine mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold shadow-lg transition-transform duration-300 hover:-translate-y-0.5 active:scale-95">
          تسوق الآن
          <ArrowLeft className="size-4" />
        </span>
      )}
    </>
  );

  return (
    <section className="relative z-10 mx-auto -mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
      <div
        style={style}
        className="group relative overflow-hidden rounded-[2rem] shadow-lift"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {/* Layered brand gradient */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(120deg, ${primary} 0%, ${primary}cc 45%, ${secondary}99 100%)`,
          }}
        />

        {/* Decorative circles */}
        <div className="pointer-events-none absolute -top-16 -left-16 size-64 rounded-full border-[18px] border-white/10" />
        <div className="pointer-events-none absolute -bottom-24 -right-10 size-72 rounded-full border-[22px] border-white/8" />
        <div
          className="pointer-events-none absolute top-1/2 left-1/3 size-40 -translate-y-1/2 rounded-full blur-3xl"
          style={{ background: `${secondary}55` }}
        />

        {/* Banner background image (optional) */}
        {banner.image?.url && (
          <img
            src={banner.image.url}
            alt={banner.title}
            className="absolute inset-0 size-full object-cover opacity-30 mix-blend-luminosity transition-transform duration-700 group-hover:scale-105"
          />
        )}

        <div className="relative flex min-h-[240px] items-center justify-between gap-6 px-7 py-10 sm:min-h-[300px] sm:px-14">
          <div className="max-w-2xl">{contentNode}</div>
          {banner.image?.url && (
            <img
              src={banner.image.url}
              alt={banner.title}
              className="hidden h-52 w-64 shrink-0 -rotate-3 rounded-3xl border-4 border-white/80 object-cover shadow-2xl transition-transform duration-500 group-hover:rotate-0 md:block"
            />
          )}
        </div>

        {/* Dots */}
        {count > 1 && (
          <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2">
            {list.map((b, i) => (
              <button
                key={b._id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`الانتقال إلى البنر ${i + 1}`}
                className={cn(
                  "h-2 rounded-full bg-white/60 transition-all duration-300 hover:bg-white",
                  i === safe ? "w-7 bg-white" : "w-2",
                )}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
