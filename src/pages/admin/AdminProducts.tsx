import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  discountPercent,
  getStockStatus,
  mainImage,
  STOCK_STATUS_BADGE,
  STOCK_STATUS_LABELS,
  type Product,
  type StockStatus,
} from "@/lib/product-utils";
import { formatIQD } from "@/lib/store-data";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  Eye,
  ImageOff,
  Loader2,
  Package,
  PackagePlus,
  Pencil,
  Search,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ProductFormDialog } from "@/components/admin/ProductFormDialog";
import { ProductViewDialog } from "@/components/admin/ProductViewDialog";

type SortKey =
  | "newest"
  | "oldest"
  | "price_asc"
  | "price_desc"
  | "stock_asc"
  | "stock_desc";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "newest", label: "الأحدث أولاً" },
  { value: "oldest", label: "الأقدم أولاً" },
  { value: "price_asc", label: "السعر: من الأقل" },
  { value: "price_desc", label: "السعر: من الأعلى" },
  { value: "stock_asc", label: "المخزون: الأقل أولاً" },
  { value: "stock_desc", label: "المخزون: الأعلى أولاً" },
];

function StockBadge({ product }: { product: Product }) {
  const status = getStockStatus(product);
  return (
    <div className="flex flex-col items-start gap-1">
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1",
          STOCK_STATUS_BADGE[status],
        )}
      >
        {STOCK_STATUS_LABELS[status]}
      </span>
      <span className="text-[11px] font-semibold text-muted-foreground">
        {product.stockQuantity ?? 0} قطعة
      </span>
    </div>
  );
}

function ProductThumb({ product }: { product: Product }) {
  const url = mainImage(product);
  if (!url) {
    return (
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-ink/8 bg-mist text-muted-foreground">
        <ImageOff className="size-5" />
      </span>
    );
  }
  return (
    <img
      src={url}
      alt={product.nameAr}
      className="size-12 shrink-0 rounded-xl border border-ink/8 object-cover shadow-soft"
    />
  );
}

function ProductName({ product }: { product: Product }) {
  return (
    <div className="min-w-0">
      <p className="max-w-[16rem] truncate text-sm font-extrabold text-ink">
        {product.nameAr}
      </p>
      {product.nameEn && (
        <p
          dir="ltr"
          className="max-w-[16rem] truncate text-start text-[11px] text-muted-foreground"
        >
          {product.nameEn}
        </p>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        {product.featured && (
          <Badge className="gap-1 rounded-full bg-gold px-2 py-0 text-[10px] font-bold text-white">
            <Star className="size-2.5 fill-current" />
            مميز
          </Badge>
        )}
        {product.condition && product.condition !== "جديد" && (
          <Badge className="gap-1 rounded-full bg-ink/75 px-2 py-0 text-[10px] font-bold text-white">
            <Sparkles className="size-2.5" />
            {product.condition}
          </Badge>
        )}
        {!product.isAvailable && (
          <Badge
            variant="outline"
            className="rounded-full border-ink/15 bg-mist px-2 py-0 text-[10px] font-bold text-muted-foreground"
          >
            مخفي
          </Badge>
        )}
      </div>
    </div>
  );
}

function errorText(error: unknown): string {
  const data = (error as { data?: unknown } | null)?.data;
  if (typeof data === "string" && data.length > 0) return data;
  return "حدث خطأ غير متوقع";
}

export default function AdminProducts() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [brand, setBrand] = useState<string>("all");
  const [stockStatus, setStockStatus] = useState<string>("all");
  const [featured, setFeatured] = useState<string>("all");
  const [sort, setSort] = useState<SortKey>("newest");

  const [viewProduct, setViewProduct] = useState<Product | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const data = useQuery(api.products.list, {
    search: search || undefined,
    category: category === "all" ? undefined : category,
    brand: brand === "all" ? undefined : brand,
    stockStatus:
      stockStatus === "all"
        ? undefined
        : (stockStatus as StockStatus),
    featured:
      featured === "all" ? undefined : featured === "featured",
    sort,
  });
  const removeProduct = useMutation(api.products.remove);

  // Debounce the search box so every keystroke doesn't re-query.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (product: Product) => {
    setViewProduct(null);
    setEditing(product);
    setFormOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeProduct({ id: deleteTarget._id as Id<"products"> });
      toast.success("تم حذف المنتج نهائياً");
      setDeleteTarget(null);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters =
    search !== "" ||
    category !== "all" ||
    brand !== "all" ||
    stockStatus !== "all" ||
    featured !== "all";

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-grad text-white shadow-brand">
            <Package className="size-6" />
          </span>
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              إدارة المنتجات
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {data
                ? `${data.products.length} منتج في كتالوج المتجر — يُحفظ مباشرة في قاعدة البيانات`
                : "جارٍ تحميل الكتالوج…"}
            </p>
          </div>
        </div>
        <Button
          type="button"
          onClick={openCreate}
          className="gap-2 rounded-full bg-brand-grad text-white shadow-brand hover:brightness-110"
        >
          <PackagePlus className="size-4" />
          إضافة منتج
        </Button>
      </div>

      {/* Toolbar: search + filters */}
      <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
        <CardContent className="flex flex-col gap-3 p-4">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ابحث بالاسم، الماركة، التصنيف أو رمز SKU…"
              className="rounded-xl pr-9"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="rounded-xl" size="sm">
                <SelectValue placeholder="التصنيف" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل التصنيفات</SelectItem>
                {(data?.categories ?? []).map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={brand} onValueChange={setBrand}>
              <SelectTrigger className="rounded-xl" size="sm">
                <SelectValue placeholder="الماركة" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الماركات</SelectItem>
                {(data?.brands ?? []).map((b) => (
                  <SelectItem key={b} value={b}>
                    {b}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={stockStatus} onValueChange={setStockStatus}>
              <SelectTrigger className="rounded-xl" size="sm">
                <SelectValue placeholder="حالة المخزون" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الحالات</SelectItem>
                <SelectItem value="in_stock">متوفر</SelectItem>
                <SelectItem value="low_stock">كمية محدودة</SelectItem>
                <SelectItem value="out_of_stock">نفذت الكمية</SelectItem>
              </SelectContent>
            </Select>
            <Select value={featured} onValueChange={setFeatured}>
              <SelectTrigger className="rounded-xl" size="sm">
                <SelectValue placeholder="المميز" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل المنتجات</SelectItem>
                <SelectItem value="featured">مميز فقط</SelectItem>
                <SelectItem value="not_featured">غير مميز</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={sort}
              onValueChange={(v) => setSort(v as SortKey)}
            >
              <SelectTrigger className="rounded-xl" size="sm">
                <SelectValue placeholder="الترتيب" />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Loading skeletons */}
      {data === undefined && (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="flex items-center gap-4 rounded-2xl border border-ink/5 bg-white p-4 shadow-soft"
            >
              <Skeleton className="size-12 rounded-xl" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-1/5" />
              </div>
              <Skeleton className="hidden h-8 w-24 sm:block" />
              <Skeleton className="hidden h-8 w-16 md:block" />
              <Skeleton className="hidden h-8 w-16 lg:block" />
            </div>
          ))}
        </div>
      )}

      {/* Desktop table */}
      {data && data.products.length > 0 && (
        <Card className="hidden overflow-hidden rounded-2xl border-ink/5 bg-white shadow-soft md:block">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-mist/60">
                  <TableHead className="px-4 text-[11px] font-bold text-muted-foreground">
                    المنتج
                  </TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">
                    الماركة
                  </TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">
                    التصنيف
                  </TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">
                    SKU
                  </TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">
                    السعر
                  </TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground">
                    المخزون
                  </TableHead>
                  <TableHead className="px-4 text-end text-[11px] font-bold text-muted-foreground">
                    إجراءات
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.products.map((product) => {
                  const discount = discountPercent(
                    product.price,
                    product.oldPrice,
                  );
                  return (
                    <TableRow
                      key={product._id}
                      className="group transition-colors hover:bg-brand/3"
                    >
                      <TableCell className="px-4">
                        <div className="flex items-center gap-3">
                          <ProductThumb product={product} />
                          <ProductName product={product} />
                        </div>
                      </TableCell>
                      <TableCell className="text-sm font-semibold text-ink/75">
                        {product.brand ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="rounded-full border-brand/20 bg-brand/5 text-[11px] font-bold text-brand"
                        >
                          {product.category ?? "بدون تصنيف"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span
                          dir="ltr"
                          className="font-mono text-xs font-semibold text-muted-foreground"
                        >
                          {product.sku ?? "—"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start">
                          <span className="text-sm font-extrabold text-ink">
                            {formatIQD(product.price)}
                          </span>
                          {discount > 0 && (
                            <span className="flex items-center gap-1 text-[11px] font-bold text-brand">
                              <Sparkles className="size-3" />
                              خصم {discount}%
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <StockBadge product={product} />
                      </TableCell>
                      <TableCell className="px-4">
                        <div className="flex items-center justify-end gap-1">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-8 rounded-lg text-ink/60 hover:bg-brand/8 hover:text-brand"
                                onClick={() => setViewProduct(product)}
                              >
                                <Eye className="size-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>عرض التفاصيل</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-8 rounded-lg text-ink/60 hover:bg-gold/12 hover:text-gold-deep"
                                onClick={() => openEdit(product)}
                              >
                                <Pencil className="size-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>تعديل</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-8 rounded-lg text-ink/60 hover:bg-brand/10 hover:text-brand"
                                onClick={() => setDeleteTarget(product)}
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>حذف</TooltipContent>
                          </Tooltip>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Mobile cards */}
      {data && data.products.length > 0 && (
        <div className="flex flex-col gap-3 md:hidden">
          {data.products.map((product) => {
            const discount = discountPercent(product.price, product.oldPrice);
            return (
              <Card
                key={product._id}
                className="rounded-2xl border-ink/5 bg-white p-4 shadow-soft"
              >
                <div className="flex items-start gap-3">
                  <ProductThumb product={product} />
                  <div className="min-w-0 flex-1">
                    <ProductName product={product} />
                    <p className="mt-1.5 text-sm font-extrabold text-ink">
                      {formatIQD(product.price)}
                      {discount > 0 && (
                        <span className="mr-2 rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-bold text-brand">
                          -{discount}%
                        </span>
                      )}
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <StockBadge product={product} />
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 rounded-lg text-ink/60 hover:bg-brand/8 hover:text-brand"
                          onClick={() => setViewProduct(product)}
                        >
                          <Eye className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 rounded-lg text-ink/60 hover:bg-gold/12 hover:text-gold-deep"
                          onClick={() => openEdit(product)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 rounded-lg text-ink/60 hover:bg-brand/10 hover:text-brand"
                          onClick={() => setDeleteTarget(product)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Empty state */}
      {data && data.products.length === 0 && (
        <Empty className="rounded-3xl border-2 border-dashed border-ink/10 bg-white/70 shadow-soft">
          <EmptyHeader>
            <EmptyMedia
              variant="icon"
              className="bg-brand-grad text-white shadow-brand"
            >
              {hasFilters ? <Search className="size-6" /> : <Package className="size-6" />}
            </EmptyMedia>
            <EmptyTitle className="font-display text-lg font-extrabold text-ink">
              {hasFilters ? "لا توجد نتائج مطابقة" : "لا توجد منتجات بعد"}
            </EmptyTitle>
            <EmptyDescription className="text-sm text-muted-foreground">
              {hasFilters
                ? "جرّب تعديل البحث أو الفلاتر للعثور على منتجات أخرى."
                : "ابدأ بإضافة أول منتج إلى كتالوج المتجر — سيظهر للعملاء فور حفظه."}
            </EmptyDescription>
          </EmptyHeader>
          {!hasFilters && (
            <EmptyContent>
              <Button
                type="button"
                onClick={openCreate}
                className="gap-2 rounded-full bg-brand-grad text-white shadow-brand hover:brightness-110"
              >
                <PackagePlus className="size-4" />
                إضافة أول منتج
              </Button>
            </EmptyContent>
          )}
        </Empty>
      )}

      {/* View dialog */}
      <ProductViewDialog
        open={viewProduct !== null}
        onOpenChange={(open) => {
          if (!open) setViewProduct(null);
        }}
        product={viewProduct}
        onEdit={viewProduct ? () => openEdit(viewProduct) : undefined}
      />

      {/* Add / edit dialog */}
      <ProductFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        product={editing}
        categories={data?.categories ?? []}
        brands={data?.brands ?? []}
      />

      {/* Delete confirmation */}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-lg font-extrabold text-ink">
              حذف المنتج نهائياً؟
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-6 text-muted-foreground">
              سيتم حذف «{deleteTarget?.nameAr}» وجميع صوره نهائياً من قاعدة
              البيانات. لا يمكن التراجع عن هذا الإجراء.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              className="rounded-full"
              disabled={deleting}
            >
              إلغاء
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void handleDelete();
              }}
              disabled={deleting}
              className="gap-2 rounded-full bg-brand text-white hover:bg-brand-deep"
            >
              {deleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  جارٍ الحذف…
                </>
              ) : (
                <>
                  <Trash2 className="size-4" />
                  نعم، احذف
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
