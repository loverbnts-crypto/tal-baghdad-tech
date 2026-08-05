import { INSTALLMENT_STEPS, monthlyPayment } from "@/lib/store-data";
import { ArrowLeft, CheckCircle2, CreditCard } from "lucide-react";
import { Link } from "react-router";
import { FadeUp } from "./Section";

export default function Installments() {
  return (
    <section id="installments" className="relative overflow-hidden bg-ink py-24 text-white sm:py-28">
      {/* Ambient glows — red + gold */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-32 right-1/4 h-96 w-96 rounded-full bg-brand/20 blur-[130px]" />
        <div className="absolute bottom-0 left-1/5 h-72 w-72 rounded-full bg-gold/15 blur-[110px]" />
        <div className="bg-dot-grid absolute inset-0 opacity-[0.05]" />
      </div>

      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
        {/* Copy */}
        <div>
          <FadeUp>
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-sm font-medium text-gold-soft">
              <CreditCard className="size-4" />
              خطط دفع مرنة
            </span>
          </FadeUp>
          <FadeUp delay={0.08}>
            <h2 className="font-display mt-5 text-3xl font-extrabold leading-tight sm:text-4xl lg:text-[2.75rem]">
              اشترِ الآن و<span className="text-gold-brand-grad">قسّط براحة</span>
            </h2>
          </FadeUp>
          <FadeUp delay={0.16}>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-white/60 sm:text-lg">
              نقسّط لك أحدث الأجهزة على دفعات شهرية مريحة بدون فوائد وبدون تعقيدات،
              بموافقة سريعة واستلام فوري للمنتج.
            </p>
          </FadeUp>

          {/* Perks */}
          <FadeUp delay={0.24}>
            <ul className="mt-7 grid gap-3 sm:grid-cols-2">
              {["دفعات شهرية بدون فوائد", "موافقة خلال دقائق", "لا حاجة لضامن", "استلام فوري للمنتج"].map(
                (perk) => (
                  <li key={perk} className="flex items-center gap-2.5 text-sm font-medium text-white/80">
                    <CheckCircle2 className="size-5 shrink-0 text-gold-soft" />
                    {perk}
                  </li>
                ),
              )}
            </ul>
          </FadeUp>

          <FadeUp delay={0.32}>
            <div className="mt-9 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <Link
                to="/installments"
                className="btn-shine inline-flex items-center justify-center gap-2 rounded-full bg-brand px-8 py-4 text-base font-bold text-white shadow-brand transition-all duration-300 hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-lift active:scale-[0.97]"
              >
                اعرف المزيد
                <ArrowLeft className="size-5" />
              </Link>
              <p className="text-sm text-white/50">
                يبدأ القسط الشهري من{" "}
                <span className="font-bold text-gold-soft">{monthlyPayment(2999000).toLocaleString("en-US")} د.ع</span>
              </p>
            </div>
          </FadeUp>
        </div>

        {/* Visual: premium credit-card style mock — gold card, red ring */}
        <FadeUp delay={0.15} className="relative mx-auto w-full max-w-md">
          <div className="animate-float-slow group">
            <div className="glass-dark relative overflow-hidden rounded-[1.75rem] p-7 shadow-lift ring-1 ring-gold/30 transition-all duration-300 group-hover:ring-gold/60 group-hover:shadow-gold">
              <div className="bg-gold-grad absolute -top-24 -left-24 h-56 w-56 rounded-full opacity-30 blur-3xl" />
              <div className="absolute -bottom-20 -right-20 h-48 w-48 rounded-full bg-brand/25 blur-3xl" />
              <div className="relative flex items-start justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-white/50">Tel Baghdad</p>
                  <p className="font-display mt-1 text-lg font-bold text-white">بطاقة تقسيط ذهبية</p>
                </div>
                <span className="flex size-11 items-center justify-center rounded-xl bg-gold-grad text-ink shadow-gold">
                  <CreditCard className="size-5" />
                </span>
              </div>

              {/* Chip */}
              <div className="relative mt-8 flex items-center gap-2">
                <span className="h-8 w-11 rounded-md bg-gradient-to-br from-gold-soft to-gold-deep" />
                <span className="text-xs font-semibold tracking-widest text-white/70">•••• 2026</span>
              </div>

              <div className="relative mt-6 flex items-end justify-between">
                <div>
                  <p className="text-[11px] text-white/45">القسط الشهري التقريبي</p>
                  <p className="font-display text-2xl font-extrabold text-white">
                    {monthlyPayment(2999000).toLocaleString("en-US")} <span className="text-sm">د.ع</span>
                  </p>
                </div>
                <p className="text-[11px] text-gold-soft">بدون فوائد • حتى 12 شهر</p>
              </div>
            </div>
          </div>

          {/* Steps chips */}
          <div className="mt-8 grid gap-3">
            {INSTALLMENT_STEPS.map((s, i) => (
              <FadeUp key={s.step} delay={0.2 + i * 0.08}>
                <div className="glass-dark flex items-center gap-4 rounded-2xl p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/40 hover:bg-white/10">
                  <span className="font-display bg-brand-gold-grad flex size-11 shrink-0 items-center justify-center rounded-xl text-lg font-black text-white shadow-brand-gold ring-1 ring-gold/40 transition-all duration-300 group-hover:bg-brand-gold-grad group-hover:text-white">
                    {s.step}
                  </span>
                  <div>
                    <p className="font-bold text-white">{s.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-white/55">{s.description}</p>
                  </div>
                </div>
              </FadeUp>
            ))}
          </div>
        </FadeUp>
      </div>
    </section>
  );
}
