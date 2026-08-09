import { TESTIMONIALS } from "@/lib/store-data";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, Quote } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { FadeUp, SectionHeading } from "./Section";

export default function Testimonials() {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    loop: true,
    direction: "rtl",
  });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [paused, setPaused] = useState(false);

  const onSelect = useCallback((api: ReturnType<typeof useEmblaCarousel>[1]) => {
    if (!api) return;
    setSelectedIndex(api.selectedScrollSnap());
    setCanPrev(api.canScrollPrev());
    setCanNext(api.canScrollNext());
  }, []);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect(emblaApi);
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    // Autoplay (pauses while hovering)
    const id = setInterval(() => {
      if (paused) return;
      if (emblaApi.canScrollNext()) emblaApi.scrollNext();
      else emblaApi.scrollTo(0);
    }, 5200);
    return () => {
      clearInterval(id);
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect, paused]);

  return (
    <section id="reviews" className="relative overflow-hidden bg-mist py-24 sm:py-28">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 left-1/2 h-72 w-[700px] -translate-x-1/2 rounded-full bg-brand/10 blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 h-56 w-56 rounded-full bg-gold/10 blur-[100px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="آراء العملاء"
          title={
            <>
              عملاؤنا <span className="text-brand-gold-grad">يتحدثون عنا</span>
            </>
          }
          subtitle="ثقتكم هي أغلى ما نملك — نقرأ آراءكم ونسعد بخدمتكم يوماً بعد يوم."
        />

        <FadeUp>
          <div
            className="relative overflow-hidden [mask-image:linear-gradient(to_left,transparent,black_4%,black_96%,transparent)]"
            ref={emblaRef}
            onPointerEnter={() => setPaused(true)}
            onPointerLeave={() => setPaused(false)}
          >
            {/* Logical -ms-4 / ps-4: the slide gap follows the RTL direction */}
            <div className="-ms-4 flex">
              {TESTIMONIALS.map((t) => (
                <div key={t.name} className="min-w-0 shrink-0 grow-0 basis-full ps-4 md:basis-1/2 lg:basis-1/3">
                  <figure className="group relative flex h-full flex-col rounded-3xl border border-ink/5 bg-white p-7 shadow-soft transition-all duration-300 hover:-translate-y-1.5 hover:border-gold/50 hover:shadow-lift">
                    <Quote className="absolute top-6 left-6 size-9 text-gold/25 transition-colors group-hover:text-gold/45" />

                    {/* Stars — gold */}
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <svg
                          key={i}
                          viewBox="0 0 20 20"
                          className={cn(
                            "size-4",
                            i < t.rating ? "fill-gold" : "fill-ink/10",
                          )}
                        >
                          <path d="M10 1.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L10 14.9l-5.3 2.7 1-5.8L1.5 7.7l5.9-.9L10 1.5z" />
                        </svg>
                      ))}
                    </div>

                    <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed text-ink/70">
                      "{t.text}"
                    </blockquote>

                    <figcaption className="mt-6 flex items-center gap-3 border-t border-ink/5 pt-5">
                      <span className="bg-brand-gold-grad flex size-11 shrink-0 items-center justify-center rounded-full font-display text-base font-black text-white shadow-brand-gold ring-1 ring-gold/40">
                        {t.initial}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-ink">{t.name}</p>
                        <p className="text-xs text-ink/45">{t.role}</p>
                      </div>
                    </figcaption>
                  </figure>
                </div>
              ))}
            </div>
          </div>
        </FadeUp>

        {/* Controls */}
        <div className="mt-10 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => emblaApi?.scrollPrev()}
            disabled={!canPrev}
            aria-label="السابق"
            className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white text-ink shadow-soft transition-all hover:border-gold hover:text-gold-deep disabled:opacity-40"
          >
            <ChevronRight className="size-5" />
          </button>

          <div className="flex items-center gap-2">
            {TESTIMONIALS.map((t, i) => (
              <button
                key={t.name}
                type="button"
                aria-label={`الانتقال للتقييم ${i + 1}`}
                onClick={() => emblaApi?.scrollTo(i)}
                className={cn(
                  "h-2 rounded-full transition-all duration-300",
                  i === selectedIndex ? "bg-brand-gold-grad w-7" : "w-2 bg-ink/15 hover:bg-ink/30",
                )}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => emblaApi?.scrollNext()}
            disabled={!canNext}
            aria-label="التالي"
            className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white text-ink shadow-soft transition-all hover:border-gold hover:text-gold-deep disabled:opacity-40"
          >
            <ChevronLeft className="size-5" />
          </button>
        </div>
      </div>
    </section>
  );
}
