import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { api } from "@/convex/_generated/api";
import type { CmsImageRef } from "@/convex/cmsDefaults";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import {
  cmsInputClass,
  fromDateTimeLocal,
  toDateTimeLocal,
  errorText,
} from "@/lib/cms-utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { CmsImageField, SectionCard } from "./CmsShared";

type Banner = Doc<"cmsBanners">;

interface BannerForm {
  id?: Id<"cmsBanners">;
  title: string;
  subtitle: string;
  image?: CmsImageRef;
  link: string;
  active: boolean;
  startAt?: number;
  endAt?: number;
}

const EMPTY_FORM: BannerForm = {
  title: "",
  subtitle: "",
  link: "",
  active: true,
};

function BannerDialog({
  open,
  onOpenChange,
  form,
  setForm,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: BannerForm;
  setForm: (f: BannerForm) => void;
  saving: boolean;
  onSave: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-3xl border-ink/5 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-lg font-extrabold text-ink">
            {form.id ? "تعديل البنر" : "إضافة بنر جديد"}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            البنر يظهر في أعلى الصفحة الرئيسية — يمكنك جدولته أو إخفاؤه في أي وقت
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-ink/70">
              عنوان البنر *
            </span>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={cmsInputClass}
              placeholder="عروض رمضان…"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-ink/70">
              النص الفرعي
            </span>
            <input
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              className={cmsInputClass}
              placeholder="خصومات تصل إلى 30%…"
            />
          </label>
          <CmsImageField
            label="صورة البنر"
            hint="يفضل صورة عريضة (16:6) — بدون صورة يظهر تصميم متدرج أنيق"
            value={form.image}
            onChange={(image) => setForm({ ...form, image })}
          />
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-ink/70">
              رابط الزر (اختياري)
            </span>
            <input
              dir="ltr"
              value={form.link}
              onChange={(e) => setForm({ ...form, link: e.target.value })}
              className={cmsInputClass}
              placeholder="#products أو https://…"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-ink/70">
                يبدأ في (اختياري)
              </span>
              <input
                type="datetime-local"
                value={toDateTimeLocal(form.startAt)}
                onChange={(e) =>
                  setForm({
                    ...form,
                    startAt: fromDateTimeLocal(e.target.value),
                  })
                }
                className={cmsInputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-ink/70">
                ينتهي في (اختياري)
              </span>
              <input
                type="datetime-local"
                value={toDateTimeLocal(form.endAt)}
                onChange={(e) =>
                  setForm({ ...form, endAt: fromDateTimeLocal(e.target.value) })
                }
                className={cmsInputClass}
              />
            </label>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-ink/8 bg-mist px-4 py-3">
            <div>
              <p className="text-sm font-bold text-ink">تفعيل البنر</p>
              <p className="text-[11px] text-muted-foreground">
                البنر النشط داخل فترة الجدولة فقط يظهر للعملاء
              </p>
            </div>
            <Switch
              checked={form.active}
              onCheckedChange={(active) => setForm({ ...form, active })}
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-full"
          >
            إلغاء
          </Button>
          <Button
            type="button"
            onClick={onSave}
            disabled={saving || !form.title.trim()}
            className="gap-2 rounded-full bg-brand px-6 font-bold text-white shadow-brand hover:bg-brand-deep"
          >
            {saving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}
            {form.id ? "حفظ التعديلات" : "إضافة البنر"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function CmsBannersTab() {
  const banners = useQuery(api.cms.listBanners);
  const saveBanner = useMutation(api.cms.saveBanner);
  const deleteBanner = useMutation(api.cms.deleteBanner);
  const reorderBanners = useMutation(api.cms.reorderBanners);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<BannerForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<Id<"cmsBanners"> | null>(null);

  const openNew = () => {
    setForm({ ...EMPTY_FORM });
    setDialogOpen(true);
  };

  const openEdit = (b: Banner) => {
    setForm({
      id: b._id,
      title: b.title,
      subtitle: b.subtitle ?? "",
      image: b.image,
      link: b.link ?? "",
      active: b.active,
      startAt: b.startAt,
      endAt: b.endAt,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveBanner({
        id: form.id,
        title: form.title,
        subtitle: form.subtitle.trim() || undefined,
        imageStorageId: form.image?.storageId,
        link: form.link.trim() || undefined,
        active: form.active,
        startAt: form.startAt,
        endAt: form.endAt,
      });
      toast.success(form.id ? "تم تحديث البنر" : "تمت إضافة البنر");
      setDialogOpen(false);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (b: Banner) => {
    setDeletingId(b._id);
    try {
      await deleteBanner({ id: b._id });
      toast.success("تم حذف البنر");
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setDeletingId(null);
    }
  };

  const move = async (index: number, dir: -1 | 1) => {
    if (!banners) return;
    const target = index + dir;
    if (target < 0 || target >= banners.length) return;
    const next = [...banners];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    await reorderBanners({ ids: next.map((b) => b._id) });
  };

  const list = banners ?? [];
  const now = Date.now();
  const isLive = (b: Banner) =>
    b.active && (!b.startAt || now >= b.startAt) && (!b.endAt || now <= b.endAt);

  return (
    <SectionCard
      icon={<ImageIcon className="size-5" />}
      title="بنرات الصفحة الرئيسية"
      description="عدة بنرات مع إعادة ترتيب وجدولة وإظهار/إخفاء"
    >
      <div className="mb-4 flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {list.length} بنر — البنرات الحية تظهر للعملاء فوراً
        </p>
        <Button
          type="button"
          onClick={openNew}
          className="gap-2 rounded-full bg-brand px-5 text-xs font-bold text-white shadow-brand hover:bg-brand-deep"
        >
          <Plus className="size-4" />
          إضافة بنر
        </Button>
      </div>

      {list.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink/15 bg-mist/60 px-6 py-14 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-brand/10">
            <CalendarClock className="size-6 text-brand-deep" />
          </span>
          <div>
            <p className="font-display text-base font-extrabold text-ink">
              لا توجد بنرات بعد
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              أضف أول بنر لعرض إعلانك في أعلى الصفحة الرئيسية
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {list.map((b, i) => (
            <div
              key={b._id}
              className="flex flex-col gap-3 rounded-2xl border border-ink/8 bg-white p-3 shadow-soft transition-all hover:border-brand/25 sm:flex-row sm:items-center"
            >
              {/* Thumbnail */}
              <div className="flex h-20 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-mist sm:w-36">
                {b.image?.url ? (
                  <img
                    src={b.image.url}
                    alt={b.title}
                    className="size-full object-cover"
                  />
                ) : (
                  <ImageIcon className="size-6 text-ink/25" />
                )}
              </div>

              {/* Info */}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display truncate text-sm font-extrabold text-ink">
                    {b.title || "بدون عنوان"}
                  </p>
                  <Badge
                    className={
                      isLive(b)
                        ? "rounded-full bg-emerald-600/10 text-[10px] font-bold text-emerald-700"
                        : "rounded-full bg-ink/8 text-[10px] font-bold text-muted-foreground"
                    }
                  >
                    {isLive(b) ? "مفعّل الآن" : b.active ? "مجدول" : "متوقف"}
                  </Badge>
                </div>
                {b.subtitle && (
                  <p className="mt-0.5 truncate text-xs text-ink/55">
                    {b.subtitle}
                  </p>
                )}
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {b.startAt || b.endAt ? (
                    <>
                      الجدولة: {b.startAt ? new Date(b.startAt).toLocaleString("ar-IQ") : "فوراً"}{" "}
                      ← {b.endAt ? new Date(b.endAt).toLocaleString("ar-IQ") : "دائم"}
                    </>
                  ) : (
                    "بدون جدولة — يظهر دائماً"
                  )}
                </p>
              </div>

              {/* Actions */}
              <div className="flex shrink-0 items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  className="flex size-9 items-center justify-center rounded-xl border border-ink/10 bg-white text-ink/60 shadow-soft transition-colors hover:border-brand/40 hover:text-brand disabled:opacity-30"
                  aria-label="تحريك لأعلى"
                >
                  <ArrowUp className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === list.length - 1}
                  className="flex size-9 items-center justify-center rounded-xl border border-ink/10 bg-white text-ink/60 shadow-soft transition-colors hover:border-brand/40 hover:text-brand disabled:opacity-30"
                  aria-label="تحريك لأسفل"
                >
                  <ArrowDown className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(b)}
                  className="flex size-9 items-center justify-center rounded-xl border border-ink/10 bg-white text-ink/60 shadow-soft transition-colors hover:border-brand/40 hover:text-brand"
                  aria-label="تعديل"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  type="button"
                  disabled={deletingId !== null}
                  onClick={() => void handleDelete(b)}
                  className="flex size-9 items-center justify-center rounded-xl border border-ink/10 bg-white text-brand/70 shadow-soft transition-colors hover:border-brand hover:bg-brand hover:text-white disabled:opacity-30"
                  aria-label="حذف"
                >
                  {deletingId === b._id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Trash2 className="size-4" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <BannerDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        form={form}
        setForm={setForm}
        saving={saving}
        onSave={() => void handleSave()}
      />
    </SectionCard>
  );
}
