import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/* Scroll-reveal wrapper */
export function FadeUp({
  children,
  delay = 0,
  className,
  y = 28,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  y?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* Consistent premium section heading */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "center",
  light = false,
  className,
}: {
  eyebrow: string;
  title: ReactNode;
  subtitle?: string;
  align?: "center" | "start";
  light?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-12 max-w-2xl md:mb-16",
        align === "center" ? "mx-auto text-center" : "text-start",
        className,
      )}
    >
      <FadeUp>
        <span
          className={cn(
            "inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium tracking-wide",
            light
              ? "border-gold/40 bg-white/5 text-gold-soft"
              : "border-brand/30 bg-brand/10 text-brand-deep",
          )}
        >
          <span className={cn("size-1.5 rounded-full", light ? "bg-gold" : "bg-gold")} />
          {eyebrow}
        </span>
      </FadeUp>
      <FadeUp delay={0.08}>
        <h2
          className={cn(
            "font-display mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem]",
            light ? "text-white" : "text-ink",
          )}
        >
          {title}
        </h2>
      </FadeUp>
      {subtitle && (
        <FadeUp delay={0.16}>
          <p
            className={cn(
              "mt-4 text-base leading-relaxed sm:text-lg",
              light ? "text-white/60" : "text-ink/55",
            )}
          >
            {subtitle}
          </p>
        </FadeUp>
      )}
    </div>
  );
}

/* Gold divider flourish — luxury accent with red ends */
export function GoldDivider({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-3", className)}>
      <span className="h-px w-12 bg-gradient-to-l from-transparent via-brand/50 to-brand/50" />
      <span className="size-2 rotate-45 bg-gold shadow-gold" />
      <span className="h-px w-12 bg-gradient-to-r from-transparent via-brand/50 to-brand/50" />
    </div>
  );
}
