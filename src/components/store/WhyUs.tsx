import { WHY_US } from "@/lib/store-data";
import { FadeUp, SectionHeading } from "./Section";

export default function WhyUs() {
  return (
    <section id="why-us" className="bg-white py-24 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="لماذا تل بغداد؟"
          title={
            <>
              تجربة تسوّق <span className="text-brand-gold-grad">تليق بك</span>
            </>
          }
          subtitle="لأنك تستحق الأفضل، نلتزم بمعايير الجودة والخدمة التي تجعلنا الخيار الأول في كربلاء."
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WHY_US.map((feature, i) => (
            <FadeUp key={feature.title} delay={i * 0.07}>
              <div className="group relative flex h-full flex-col items-center overflow-hidden rounded-3xl border border-ink/5 bg-mist p-7 text-center transition-all duration-300 hover:-translate-y-2 hover:border-gold/50 hover:bg-white hover:shadow-lift">
                <span className="bg-brand-gold-grad absolute top-0 left-1/2 h-1 w-0 -translate-x-1/2 rounded-full transition-all duration-300 group-hover:w-3/4" />
                <span className="flex size-16 items-center justify-center rounded-2xl bg-brand/10 text-brand-deep ring-1 ring-transparent transition-all duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:bg-brand-gold-grad group-hover:text-white group-hover:ring-gold/50 group-hover:shadow-brand-gold">
                  <feature.icon className="size-7" strokeWidth={1.9} />
                </span>
                <h3 className="font-display mt-5 text-base font-extrabold text-ink">{feature.title}</h3>
                <p className="mt-2.5 text-[13px] leading-relaxed text-ink/55">{feature.description}</p>
              </div>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  );
}
