import { Award, Boxes, Truck, Users } from "lucide-react";
import { motion } from "framer-motion";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import CountUp from "./CountUp";

export default function StatsBand() {
  const data = useQuery(api.products.publicList);
  const availableProducts = data?.products.length ?? 0;

  const STATS = [
    { icon: Award, to: 7, suffix: "+", label: "سنوات من الخبرة" },
    { icon: Boxes, to: Math.max(availableProducts, 1), suffix: "+", label: "منتج متوفر" },
    { icon: Users, to: 50000, suffix: "+", label: "عميل سعيد" },
  ];

  return (
    <section
      aria-label="إحصائيات المتجر"
      className="relative overflow-hidden bg-brand-grad py-16 sm:py-20"
    >
      {/* Decorative layer */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 right-1/4 h-72 w-72 rounded-full bg-gold/20 blur-[120px]" />
        <div className="absolute bottom-0 left-1/5 h-64 w-64 rounded-full bg-white/10 blur-[110px]" />
        <div className="bg-dot-grid absolute inset-0 text-white opacity-[0.05]" />
        {/* Thin gold curves across the band */}
        <svg
          className="absolute inset-x-0 top-0 h-full w-full"
          viewBox="0 0 1440 300"
          fill="none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 260 C 360 190 1080 330 1440 220"
            stroke="#D4AF37"
            strokeWidth="1.5"
            strokeOpacity="0.35"
            fill="none"
          />
          <path
            d="M0 280 C 380 210 1060 350 1440 240"
            stroke="white"
            strokeWidth="1"
            strokeOpacity="0.18"
            fill="none"
          />
        </svg>
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {STATS.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 26 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.6, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center gap-4 text-center"
            >
              <span className="flex size-16 items-center justify-center rounded-2xl bg-white/10 text-gold-soft ring-1 ring-gold/50 shadow-gold backdrop-blur transition-transform duration-300 hover:scale-110">
                <s.icon className="size-8" strokeWidth={1.8} />
              </span>
              <div>
                <div className="font-display text-4xl font-black tracking-tight text-white sm:text-5xl">
                  <CountUp to={s.to} suffix={s.suffix} />
                </div>
                <div className="mt-2 text-sm font-medium text-white/75 sm:text-base">
                  {s.label}
                </div>
              </div>
            </motion.div>
          ))}

          {/* Delivery stat — special card */}
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.6, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-gold/40 bg-white/10 p-7 text-center backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:bg-white/15 hover:shadow-gold"
          >
            <span className="flex size-14 items-center justify-center rounded-full bg-gold-grad text-ink shadow-gold">
              <Truck className="size-7" strokeWidth={1.9} />
            </span>
            <p className="font-display text-lg font-extrabold leading-snug text-white">
              توصيل داخل كربلاء
              <br />
              <span className="text-gold-soft">خلال 24 ساعة</span>
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
