import { REPAIR_SERVICES } from "@/lib/store-data";
import { ArrowLeft, CheckCircle2, Phone, Wrench } from "lucide-react";
import { Link } from "react-router";
import { FadeUp, SectionHeading } from "./Section";

export default function RepairServices() {
  return (
    <section id="repair" className="bg-mist py-24 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="خدمات الصيانة"
          title={
            <>
              صيانة احترافية <span className="text-brand-grad">بقطع أصلية</span>
            </>
          }
          subtitle="فريق فني متخصص مجهز بأحدث المعدات لتشخيص وإصلاح جميع أجهزتك بسرعة وضمان على العمل."
        />

        <div className="grid gap-5 md:grid-cols-3">
          {REPAIR_SERVICES.map((service, i) => (
            <FadeUp key={service.title} delay={i * 0.08}>
              <div className="group flex h-full flex-col rounded-3xl border border-ink/5 bg-white p-7 shadow-soft transition-all duration-300 hover:-translate-y-2 hover:border-gold/50 hover:shadow-lift">
                <div className="flex items-center justify-between">
                  <span className="bg-brand flex size-14 items-center justify-center rounded-2xl text-white shadow-brand transition-all duration-300 group-hover:-rotate-6 group-hover:scale-110">
                    <service.icon className="size-7" strokeWidth={1.9} />
                  </span>
                  <Wrench className="size-5 text-ink/15 transition-all duration-300 group-hover:rotate-12 group-hover:text-gold" />
                </div>

                <h3 className="font-display mt-6 text-xl font-extrabold text-ink">
                  {service.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-ink/55">{service.description}</p>

                <ul className="mt-5 space-y-2.5">
                  {service.points.map((point) => (
                    <li key={point} className="flex items-center gap-2 text-sm font-medium text-ink/70">
                      <CheckCircle2 className="size-4 shrink-0 text-brand-deep" />
                      {point}
                    </li>
                  ))}
                </ul>

                <Link
                  to="/repair"
                  className="mt-auto inline-flex items-center gap-2 pt-6 text-sm font-bold text-brand-deep transition-colors hover:text-gold-deep"
                >
                  احجز صيانة
                  <ArrowLeft className="size-4 transition-transform duration-300 group-hover:-translate-x-1" />
                </Link>
              </div>
            </FadeUp>
          ))}
        </div>

        {/* Booking CTA banner */}
        <FadeUp delay={0.2}>
          <div className="relative mt-12 overflow-hidden rounded-3xl bg-ink p-8 sm:p-10">
            <div className="bg-brand-grad absolute -top-20 -right-20 h-64 w-64 rounded-full opacity-25 blur-3xl" />
            <div className="bg-gold-grad absolute -bottom-24 -left-16 h-64 w-64 rounded-full opacity-15 blur-3xl" />
            <div className="relative flex flex-col items-center justify-between gap-6 text-center md:flex-row md:text-start">
              <div className="max-w-xl">
                <h3 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                  جهازك بحاجة إلى صيانة؟ <span className="text-gold-brand-grad">نحن جاهزون</span>
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-white/60 sm:text-base">
                  سجّل طلب صيانة الآن وسنقوم بتشخيص جهازك مجاناً وتقديم عرض سعر واضح قبل البدء بأي عمل.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/repair"
                  className="btn-shine inline-flex items-center justify-center gap-2 rounded-full bg-brand px-7 py-3.5 text-sm font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep active:scale-[0.97]"
                >
                  سجّل طلب صيانة
                  <ArrowLeft className="size-4" />
                </Link>
                <a
                  href="#contact"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-7 py-3.5 text-sm font-semibold text-white backdrop-blur transition-colors hover:border-gold hover:text-gold-soft"
                >
                  <Phone className="size-4" />
                  اتصل بنا
                </a>
              </div>
            </div>
          </div>
        </FadeUp>
      </div>
    </section>
  );
}
