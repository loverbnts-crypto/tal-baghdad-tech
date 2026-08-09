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

/* Consistent premium section heading — compact variant for tidy sections */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "center",
  light = false,
  compact = false,
  className,
}: {
  eyebrow: string;
  title: ReactNode;
  subtitle?: string;
  align?: "center" | "start";
  light?: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "max-w-2xl",
        compact ? "mb-8 md:mb-10" : "mb-12 md:mb-16",
        align === "center" ? "mx-auto text-center" : "text-start",
        className,
      )}
    >
      <FadeUp>
        <span
          className={cn(
            "inline-flex items-center gap-2 rounded-full border font-medium tracking-wide",
            compact ? "px-3 py-1 text-xs" : "px-4 py-1.5 text-sm",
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
            "font-display mt-3 leading-tight tracking-tight",
            compact
              ? "text-2xl font-extrabold sm:text-3xl"
              : "mt-4 text-3xl font-extrabold sm:text-4xl lg:text-[2.75rem]",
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
              "leading-relaxed",
              compact ? "mt-3 text-sm sm:text-base" : "mt-4 text-base sm:text-lg",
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

/* Section title between two thin gold lines — «———  الكلمة  ———»,
 * replaces the old diamond flourish (the requested «word between the
 * lines» style). */
export function LineTitle({
  title,
  subtitle,
  light = false,
  className,
}: {
  title: ReactNode;
  subtitle?: string;
  light?: boolean;
  className?: string;
}) {
  return (
    <FadeUp className={className}>
      <div className="flex items-center justify-center gap-3 sm:gap-4">
        <span className="h-px w-12 bg-gradient-to-l from-transparent via-gold/70 to-gold sm:w-16" />
        <h2
          className={cn(
            "font-display text-center text-xl font-extrabold tracking-tight sm:text-2xl",
            light ? "text-white" : "text-ink",
          )}
        >
          {title}
        </h2>
        <span className="h-px w-12 bg-gradient-to-r from-transparent via-gold/70 to-gold sm:w-16" />
      </div>
      {subtitle && (
        <p
          className={cn(
            "mx-auto mt-2 max-w-xl text-center text-xs leading-relaxed sm:text-sm",
            light ? "text-white/60" : "text-ink/55",
          )}
        >
          {subtitle}
        </p>
      )}
    </FadeUp>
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
