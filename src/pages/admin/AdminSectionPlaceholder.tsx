import { Card, CardContent } from "@/components/ui/card";
import { Construction, type LucideIcon } from "lucide-react";

interface AdminSectionPlaceholderProps {
  title: string;
  description: string;
  icon: LucideIcon;
  features: string[];
}

/**
 * Shared placeholder body for admin sections that are not implemented yet.
 * Structure and navigation are in place; features arrive step by step.
 */
export default function AdminSectionPlaceholder({
  title,
  description,
  icon: Icon,
  features,
}: AdminSectionPlaceholderProps) {
  return (
    <div className="flex flex-col gap-6">
      {/* Section header */}
      <div className="flex items-center gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-grad text-white shadow-brand">
          <Icon className="size-6" />
        </span>
        <div>
          <h2 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
            {title}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        </div>
      </div>

      {/* Placeholder body */}
      <Card className="rounded-3xl border-dashed border-ink/15 bg-white/70 shadow-soft">
        <CardContent className="flex flex-col items-center gap-4 px-6 py-14 text-center">
          <span className="relative flex size-16 items-center justify-center rounded-2xl bg-gold/12 text-gold-deep ring-1 ring-gold/30">
            <Construction className="size-8" />
          </span>
          <div>
            <h3 className="font-display text-lg font-extrabold text-ink">
              هذه الوحدة قيد الإنشاء
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
              تم تجهيز هيكل اللوحة والتنقل بالكامل. سيتم بناء ميزات هذه الوحدة
              في الخطوات القادمة.
            </p>
          </div>
          <ul className="w-full max-w-md space-y-2 text-start">
            {features.map((feature) => (
              <li
                key={feature}
                className="flex items-center gap-2.5 rounded-xl border border-ink/5 bg-white px-4 py-2.5 text-sm font-semibold text-ink/75"
              >
                <span className="size-1.5 shrink-0 rounded-full bg-brand shadow-brand" />
                {feature}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
