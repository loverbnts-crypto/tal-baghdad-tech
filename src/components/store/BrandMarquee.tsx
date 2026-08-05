import { BRANDS } from "@/lib/store-data";

export default function BrandMarquee() {
  const row = [...BRANDS, ...BRANDS];
  return (
    <section className="relative border-y border-ink/5 bg-white py-8" aria-label="الماركات المتوفرة">
      <div className="mx-auto max-w-7xl overflow-hidden px-4 sm:px-6 lg:px-8">
        <p className="mb-5 text-center text-xs font-semibold uppercase tracking-[0.25em] text-ink/40">
          نقدم لكم أفضل الماركات العالمية
        </p>
        <div className="relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
          <div className="animate-marquee flex w-max items-center gap-10" dir="ltr">
            {row.map((brand, i) => (
              <div key={`${brand}-${i}`} className="flex items-center gap-10">
                <span className="font-display text-xl font-bold tracking-tight text-ink/35 transition-colors hover:text-brand-deep sm:text-2xl">
                  {brand}
                </span>
                <span className="size-1.5 rounded-full bg-gold/60" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
