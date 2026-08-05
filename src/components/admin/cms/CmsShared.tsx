import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { CmsImageRef } from "@/convex/cmsDefaults";
import { cn } from "@/lib/utils";
import { useMutation } from "convex/react";
import { ImagePlus, Loader2, Save, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

/* ------------------------------------------------------------------ */
/*  SectionCard — consistent white card wrapper                        */
/* ------------------------------------------------------------------ */

export function SectionCard({
  icon,
  title,
  description,
  children,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-3xl border border-ink/5 bg-white p-5 shadow-soft sm:p-6",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-grad text-white shadow-brand">
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-base font-extrabold text-ink">
            {title}
          </h3>
          {description && (
            <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  CmsSaveBar — the consistent save button                            */
/* ------------------------------------------------------------------ */

export function CmsSaveBar({
  saving,
  onSave,
}: {
  saving: boolean;
  onSave: () => void;
}) {
  return (
    <div className="mt-6 flex items-center justify-end gap-3 border-t border-ink/5 pt-5">
      <p className="hidden text-[11px] text-muted-foreground sm:block">
        الحفظ ينشر التغييرات على الموقع مباشرة
      </p>
      <Button
        type="button"
        onClick={onSave}
        disabled={saving}
        className="gap-2 rounded-full bg-brand px-7 text-sm font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep hover:shadow-lift active:scale-95 disabled:opacity-60"
      >
        {saving ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Save className="size-4" />
        )}
        حفظ التغييرات
      </Button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  CmsImageField — single-image uploader for any CMS image slot       */
/* ------------------------------------------------------------------ */

export function CmsImageField({
  label,
  hint,
  value,
  onChange,
  className,
}: {
  label: string;
  hint?: string;
  value?: CmsImageRef;
  onChange: (value?: CmsImageRef) => void;
  className?: string;
}) {
  const generateUploadUrl = useMutation(api.cms.generateUploadUrl);
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const pick = async (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    setUploading(true);
    try {
      const uploadUrl = await generateUploadUrl();
      const res = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!res.ok) throw new Error("upload failed");
      const { storageId } = (await res.json()) as { storageId: string };
      onChange({ storageId, url: URL.createObjectURL(file) });
    } catch {
      toast.error("تعذر رفع الصورة، حاول مرة أخرى");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <span className="text-xs font-bold text-ink/70">{label}</span>
      <div className="flex items-center gap-3">
        {value?.url ? (
          <div className="relative shrink-0 overflow-hidden rounded-2xl border border-ink/10 bg-mist shadow-soft">
            <img
              src={value.url}
              alt={label}
              className="h-20 w-28 object-cover"
            />
            <button
              type="button"
              onClick={() => onChange(undefined)}
              aria-label="إزالة الصورة"
              className="absolute left-1 top-1 flex size-6 items-center justify-center rounded-lg bg-ink/70 text-white opacity-0 transition-opacity hover:bg-brand group-hover:opacity-100"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-2xl border-2 border-dashed border-ink/15 bg-mist/50 text-[11px] font-semibold text-muted-foreground">
            بدون صورة
          </div>
        )}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-brand/30 bg-brand/5 px-4 py-2 text-xs font-bold text-brand transition-all hover:border-brand hover:bg-brand hover:text-white active:scale-95 disabled:opacity-60"
          >
            {uploading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <ImagePlus className="size-3.5" />
            )}
            {value?.url ? "تغيير الصورة" : "رفع صورة"}
          </button>
          {value?.url && (
            <button
              type="button"
              onClick={() => onChange(undefined)}
              className="inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold text-brand/70 transition-colors hover:text-brand"
            >
              <Trash2 className="size-3" />
              إزالة
            </button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void pick(e.target.files?.[0])}
        />
      </div>
      {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
    </div>
  );
}
