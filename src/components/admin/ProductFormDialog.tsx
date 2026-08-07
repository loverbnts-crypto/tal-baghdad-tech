import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { discountPercent, PRODUCT_CONDITIONS } from "@/lib/product-utils";
import { cn } from "@/lib/utils";
import { useMutation } from "convex/react";
import { BadgeCheck, Loader2, Percent, Sparkles, Tag } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ProductImageUploader,
  type UploadedImage,
} from "./ProductImageUploader";
import type { Product } from "@/lib/product-utils";

interface ProductFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The product being edited, or null when creating a new one. */
  product: Product | null;
  categories: string[];
  brands: string[];
}

interface FormState {
  nameAr: string;
  nameEn: string;
  brand: string;
  category: string;
  condition: string;
  sku: string;
  barcode: string;
  price: string;
  oldPrice: string;
  stockQuantity: string;
  lowStockThreshold: string;
  warranty: string;
  description: string;
  specs: string;
  features: string;
  featured: boolean;
  isAvailable: boolean;
}

const EMPTY_FORM: FormState = {
  nameAr: "",
  nameEn: "",
  brand: "",
  category: "",
  condition: "جديد",
  sku: "",
  barcode: "",
  price: "",
  oldPrice: "",
  stockQuantity: "0",
  lowStockThreshold: "5",
  warranty: "",
  description: "",
  specs: "",
  features: "",
  featured: false,
  isAvailable: true,
};

function toFormState(product: Product | null): FormState {
  if (!product) return EMPTY_FORM;
  return {
    nameAr: product.nameAr ?? "",
    nameEn: product.nameEn ?? "",
    brand: product.brand ?? "",
    category: product.category ?? "",
    condition: product.condition ?? "جديد",
    sku: product.sku ?? "",
    barcode: product.barcode ?? "",
    price: product.price ? String(product.price) : "",
    oldPrice: product.oldPrice ? String(product.oldPrice) : "",
    stockQuantity: String(product.stockQuantity ?? 0),
    lowStockThreshold: String(product.lowStockThreshold ?? 5),
    warranty: product.warranty ?? "",
    description: product.description ?? "",
    specs: (product.specs ?? []).join("\n"),
    features: (product.features ?? []).join("\n"),
    featured: product.featured ?? false,
    isAvailable: product.isAvailable ?? true,
  };
}

function errorText(error: unknown): string {
  const data = (error as { data?: unknown } | null)?.data;
  if (typeof data === "string" && data.length > 0) return data;
  if (error instanceof Error && error.message) return error.message;
  return "حدث خطأ غير متوقع، حاول مرة أخرى";
}

function toLines(value: string): string[] | undefined {
  const lines = value
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.length > 0 ? lines : undefined;
}

export function ProductFormDialog({
  open,
  onOpenChange,
  product,
  categories,
  brands,
}: ProductFormDialogProps) {
  const createProduct = useMutation(api.products.create);
  const updateProduct = useMutation(api.products.update);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset the form every time the dialog opens for a different product.
  useEffect(() => {
    if (open) {
      setForm(toFormState(product));
      setImages(
        (product?.images ?? []).map((img, index) => ({
          key: `existing-${index}-${img.storageId}`,
          storageId: img.storageId,
          url: img.url,
        })),
      );
      setError(null);
    }
  }, [open, product]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const price = parseFloat(form.price);
  const oldPrice = parseFloat(form.oldPrice);
  const discount = useMemo(
    () => (Number.isFinite(price) ? discountPercent(price, oldPrice) : 0),
    [price, oldPrice],
  );
  const generatedSkuPreview = useMemo(() => {
    const tag = (form.category || "PRD")
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 12)
      .toUpperCase();
    return `TB-${tag || "PRD"}-••••••`;
  }, [form.category]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!form.nameAr.trim()) {
      setError("اسم المنتج (بالعربية) مطلوب");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setError("أدخل سعراً صحيحاً أكبر من صفر");
      return;
    }
    const stock = parseInt(form.stockQuantity, 10);
    if (!Number.isFinite(stock) || stock < 0) {
      setError("أدخل كمية مخزون صحيحة (صفر أو أكثر)");
      return;
    }

    const payload = {
      nameAr: form.nameAr.trim(),
      nameEn: form.nameEn.trim() || undefined,
      brand: form.brand.trim() || undefined,
      category: form.category.trim() || undefined,
      condition: form.condition.trim() || undefined,
      sku: form.sku.trim() || undefined,
      barcode: form.barcode.trim() || undefined,
      price,
      oldPrice: Number.isFinite(oldPrice) && oldPrice > 0 ? oldPrice : undefined,
      stockQuantity: stock,
      lowStockThreshold:
        parseInt(form.lowStockThreshold, 10) || undefined,
      warranty: form.warranty.trim() || undefined,
      description: form.description.trim() || undefined,
      specs: toLines(form.specs),
      features: toLines(form.features),
      featured: form.featured,
      isAvailable: form.isAvailable,
      storageIds: images
        .map((img) => img.storageId)
        .filter((id): id is string => !!id),
    };

    setSaving(true);
    try {
      if (product) {
        await updateProduct({ id: product._id as Id<"products">, ...payload });
        toast.success("تم حفظ تعديلات المنتج بنجاح");
      } else {
        await createProduct(payload);
        toast.success("تمت إضافة المنتج إلى المتجر بنجاح");
      }
      onOpenChange(false);
    } catch (err) {
      setError(errorText(err));
      toast.error(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-ink/5 px-6 py-5 text-start">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-grad text-white shadow-brand">
              <Tag className="size-5" />
            </span>
            <div>
              <DialogTitle className="font-display text-lg font-extrabold text-ink">
                {product ? "تعديل المنتج" : "إضافة منتج جديد"}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {product
                  ? "حدّث معلومات المنتج وسيتم حفظها فوراً في قاعدة البيانات"
                  : "أدخل بيانات المنتج وسيُحفظ مباشرة في قاعدة بيانات المتجر"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="max-h-[62vh] overflow-y-auto px-6 py-5">
            <div className="flex flex-col gap-6">
              {/* Names */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="nameAr">
                    اسم المنتج (بالعربية) <span className="text-brand">*</span>
                  </Label>
                  <Input
                    id="nameAr"
                    value={form.nameAr}
                    onChange={(e) => set("nameAr", e.target.value)}
                    placeholder="مثال: آيفون 15 برو ماكس 256GB"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="nameEn">اسم المنتج (بالإنجليزية)</Label>
                  <Input
                    id="nameEn"
                    value={form.nameEn}
                    onChange={(e) => set("nameEn", e.target.value)}
                    placeholder="iPhone 15 Pro Max 256GB"
                    dir="ltr"
                  />
                </div>
              </div>

              {/* Brand + category + condition */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="brand">الماركة</Label>
                  <Input
                    id="brand"
                    value={form.brand}
                    onChange={(e) => set("brand", e.target.value)}
                    placeholder="Apple, Samsung, …"
                    list="product-brands"
                  />
                  <datalist id="product-brands">
                    {brands.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="category">التصنيف</Label>
                  <Input
                    id="category"
                    value={form.category}
                    onChange={(e) => set("category", e.target.value)}
                    placeholder="الهواتف، اللابتوبات، …"
                    list="product-categories"
                  />
                  <datalist id="product-categories">
                    {categories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="condition">حالة المنتج</Label>
                  <Select
                    value={form.condition}
                    onValueChange={(v) => set("condition", v)}
                  >
                    <SelectTrigger id="condition" className="h-11 rounded-xl">
                      <SelectValue placeholder="اختر الحالة" />
                    </SelectTrigger>
                    <SelectContent>
                      {PRODUCT_CONDITIONS.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    المستعمل يظهر في قسم «المستعمل» بالصفحة الرئيسية
                  </p>
                </div>
              </div>

              {/* SKU + barcode */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sku">رمز المنتج (SKU)</Label>
                  <Input
                    id="sku"
                    value={form.sku}
                    onChange={(e) => set("sku", e.target.value)}
                    placeholder="اتركه فارغاً للتوليد التلقائي"
                    dir="ltr"
                  />
                  {!form.sku.trim() && (
                    <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Sparkles className="size-3 text-gold-deep" />
                      سيُولَّد تلقائياً:{" "}
                      <span dir="ltr" className="font-mono text-[11px] text-gold-deep">
                        {generatedSkuPreview}
                      </span>
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="barcode">الباركود (اختياري)</Label>
                  <Input
                    id="barcode"
                    value={form.barcode}
                    onChange={(e) => set("barcode", e.target.value)}
                    placeholder="رمز الباركود إن وجد"
                    dir="ltr"
                  />
                </div>
              </div>

              {/* Pricing */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="price">
                    السعر (د.ع) <span className="text-brand">*</span>
                  </Label>
                  <Input
                    id="price"
                    type="number"
                    min="0"
                    step="1000"
                    value={form.price}
                    onChange={(e) => set("price", e.target.value)}
                    placeholder="2999000"
                    dir="ltr"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="oldPrice">السعر القديم (قبل الخصم)</Label>
                  <Input
                    id="oldPrice"
                    type="number"
                    min="0"
                    step="1000"
                    value={form.oldPrice}
                    onChange={(e) => set("oldPrice", e.target.value)}
                    placeholder="3499000"
                    dir="ltr"
                  />
                </div>
                <div className="flex flex-col justify-end gap-1.5">
                  <Label>الخصم التلقائي</Label>
                  <div
                    className={cn(
                      "flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-extrabold",
                      discount > 0
                        ? "border-gold/40 bg-gold/10 text-gold-deep"
                        : "border-ink/10 bg-mist text-muted-foreground",
                    )}
                  >
                    <Percent className="size-4" />
                    {discount > 0 ? `${discount}%` : "لا يوجد خصم"}
                  </div>
                </div>
              </div>

              {/* Stock */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="stockQuantity">
                    كمية المخزون <span className="text-brand">*</span>
                  </Label>
                  <Input
                    id="stockQuantity"
                    type="number"
                    min="0"
                    step="1"
                    value={form.stockQuantity}
                    onChange={(e) => set("stockQuantity", e.target.value)}
                    dir="ltr"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="lowStockThreshold">
                    حد التنبيه عند انخفاض المخزون
                  </Label>
                  <Input
                    id="lowStockThreshold"
                    type="number"
                    min="0"
                    step="1"
                    value={form.lowStockThreshold}
                    onChange={(e) => set("lowStockThreshold", e.target.value)}
                    dir="ltr"
                  />
                </div>
              </div>

              {/* Warranty */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="warranty">الضمان</Label>
                <Input
                  id="warranty"
                  value={form.warranty}
                  onChange={(e) => set("warranty", e.target.value)}
                  placeholder="مثال: ضمان رسمي سنة كاملة"
                />
              </div>

              {/* Description */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="description">وصف المنتج</Label>
                <Textarea
                  id="description"
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder="اكتب وصفاً واضحاً وجذاباً للمنتج…"
                  rows={4}
                />
              </div>

              {/* Specs + features */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="specs">المواصفات الفنية</Label>
                  <Textarea
                    id="specs"
                    value={form.specs}
                    onChange={(e) => set("specs", e.target.value)}
                    placeholder={"كل سطر مواصفة واحدة:\nشاشة 6.7 بوصة\nذاكرة 256GB"}
                    rows={5}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="features">مميزات المنتج</Label>
                  <Textarea
                    id="features"
                    value={form.features}
                    onChange={(e) => set("features", e.target.value)}
                    placeholder={"كل سطر ميزة واحدة:\nبطارية تدوم يوم كامل\nشحن سريع"}
                    rows={5}
                  />
                </div>
              </div>

              {/* Images */}
              <div className="flex flex-col gap-2">
                <Label>صور المنتج</Label>
                <p className="text-[11px] text-muted-foreground">
                  الصورة الأولى هي الرئيسية — اسحب الصور لإعادة الترتيب
                </p>
                <ProductImageUploader images={images} onChange={setImages} />
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-ink/8 bg-white p-4 transition-colors hover:border-gold/40",
                    form.featured && "border-gold/50 bg-gold/5",
                  )}
                >
                  <span className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-gold/12 text-gold-deep">
                      <Sparkles className="size-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-extrabold text-ink">
                        منتج مميز
                      </span>
                      <span className="block text-[11px] text-muted-foreground">
                        يظهر في قسم المنتجات المميزة بالمتجر
                      </span>
                    </span>
                  </span>
                  <Switch
                    checked={form.featured}
                    onCheckedChange={(v) => set("featured", v)}
                  />
                </label>
                <label
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-ink/8 bg-white p-4 transition-colors hover:border-brand/40",
                    form.isAvailable && "border-brand/30 bg-brand/5",
                  )}
                >
                  <span className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-brand/10 text-brand">
                      <BadgeCheck className="size-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-extrabold text-ink">
                        متاح للبيع
                      </span>
                      <span className="block text-[11px] text-muted-foreground">
                        معروض للعملاء في المتجر
                      </span>
                    </span>
                  </span>
                  <Switch
                    checked={form.isAvailable}
                    onCheckedChange={(v) => set("isAvailable", v)}
                  />
                </label>
              </div>

              {error && (
                <p className="rounded-xl border border-brand/20 bg-brand/5 px-4 py-2.5 text-sm font-semibold text-brand">
                  {error}
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="border-t border-ink/5 px-6 py-4">
            <div className="flex w-full items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={saving}
                className="rounded-full"
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="rounded-full bg-brand-grad text-white shadow-brand hover:brightness-110"
              >
                {saving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    جارٍ الحفظ…
                  </>
                ) : product ? (
                  "حفظ التعديلات"
                ) : (
                  "إضافة المنتج"
                )}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
