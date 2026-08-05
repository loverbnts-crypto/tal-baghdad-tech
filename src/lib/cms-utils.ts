import { api } from "@/convex/_generated/api";
import {
  CMS_DEFAULTS,
  type CmsContent,
  type CmsSectionKey,
} from "@/convex/cmsDefaults";
import { useMutation, useQuery } from "convex/react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

/* ------------------------------------------------------------------ */
/*  Shared input classes (premium RTL white/red/gold)                  */
/* ------------------------------------------------------------------ */

export const cmsInputClass =
  "h-11 w-full rounded-xl border border-ink/10 bg-white px-3.5 text-sm font-semibold text-ink shadow-soft outline-none transition-colors placeholder:text-ink/30 focus:border-brand/40 focus:ring-2 focus:ring-brand/15";

export const cmsTextareaClass =
  "w-full resize-none rounded-xl border border-ink/10 bg-white p-3.5 text-sm leading-6 text-ink shadow-soft outline-none transition-colors placeholder:text-ink/30 focus:border-brand/40 focus:ring-2 focus:ring-brand/15";

export function errorText(error: unknown): string {
  const data = (error as { data?: unknown } | null)?.data;
  if (typeof data === "string" && data.length > 0) return data;
  if (error instanceof Error && error.message) return error.message;
  return "حدث خطأ، حاول مرة أخرى";
}

/* ------------------------------------------------------------------ */
/*  useCmsSection — reactive section value + save mutation             */
/* ------------------------------------------------------------------ */

export function useCmsSection(key: CmsSectionKey) {
  const content = useQuery(api.cms.publicContent);
  const updateSection = useMutation(api.cms.updateSection);
  const [saving, setSaving] = useState(false);

  const value = (content as CmsContent | undefined)?.[key] ?? CMS_DEFAULTS[key];

  const save = useCallback(
    async (next: unknown) => {
      setSaving(true);
      try {
        await updateSection({ key, value: next });
        toast.success("تم الحفظ — الموقع يعكس التغيير فوراً");
      } catch (error) {
        toast.error(errorText(error));
      } finally {
        setSaving(false);
      }
    },
    [updateSection, key],
  );

  return { value, save, saving, loaded: content !== undefined };
}

/* ------------------------------------------------------------------ */
/*  Datetime helpers (banner scheduling)                               */
/* ------------------------------------------------------------------ */

/** epoch ms → "YYYY-MM-DDTHH:mm" (local) for <input type="datetime-local"> */
export function toDateTimeLocal(epoch?: number): string {
  if (!epoch || !Number.isFinite(epoch)) return "";
  const d = new Date(epoch);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

/** "YYYY-MM-DDTHH:mm" (local) → epoch ms, or undefined when empty/invalid */
export function fromDateTimeLocal(value: string): number | undefined {
  if (!value) return undefined;
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? t : undefined;
}
