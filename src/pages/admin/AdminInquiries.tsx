import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/convex/_generated/api";
import type { InquiryStatus } from "@/convex/schema";
import {
  copyPhone,
  formatInquiryDateTime,
  INQUIRY_STATUSES,
  INQUIRY_STATUS_LABELS,
  inquiryStatusMeta,
  waInquiryLink,
  type Inquiry,
} from "@/lib/inquiries-utils";
import { useMutation, useQuery } from "convex/react";
import {
  Archive,
  ArchiveRestore,
  CheckCheck,
  Copy,
  Eye,
  Inbox,
  Loader2,
  Mail,
  MailOpen,
  MessageCircle,
  NotebookPen,
  Phone,
  RotateCcw,
  Search,
  Send,
  Trash2,
  User,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

function errorText(error: unknown): string {
  const data = (error as { data?: unknown } | null)?.data;
  if (typeof data === "string" && data.length > 0) return data;
  if (error instanceof Error && error.message) return error.message;
  return "حدث خطأ، حاول مرة أخرى";
}

function StatusBadge({ status }: { status: InquiryStatus }) {
  const meta = inquiryStatusMeta(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${meta.badge}`}
    >
      <span className={`size-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export default function AdminInquiries() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [statusFilter, setStatusFilter] = useState<InquiryStatus | "all">("all");
  const [viewing, setViewing] = useState<Inquiry | null>(null);
  const [replyNotes, setReplyNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [deleting, setDeleting] = useState<Inquiry | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const data = useQuery(api.inquiries.list, {
    search: debounced || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
  });
  const stats = useQuery(api.inquiries.stats);
  const markRead = useMutation(api.inquiries.markRead);
  const markUnread = useMutation(api.inquiries.markUnread);
  const archive = useMutation(api.inquiries.archive);
  const unarchive = useMutation(api.inquiries.unarchive);
  const remove = useMutation(api.inquiries.remove);
  const saveNotes = useMutation(api.inquiries.updateReplyNotes);

  const inquiries = data ?? [];
  const loading = data === undefined;

  const countOf = (s: InquiryStatus) => stats?.byStatus[s] ?? 0;

  const statusTabs: { value: InquiryStatus | "all"; label: string; count: number }[] = [
    { value: "all", label: "الكل", count: stats?.total ?? 0 },
    ...INQUIRY_STATUSES.map((s) => ({
      value: s.value,
      label: s.label,
      count: countOf(s.value),
    })),
  ];

  const openInquiry = async (inquiry: Inquiry) => {
    setViewing(inquiry);
    setReplyNotes(inquiry.replyNotes ?? "");
    if (inquiry.status === "new") {
      setPendingId(inquiry._id);
      try {
        await markRead({ id: inquiry._id });
        setViewing((v) => (v && v._id === inquiry._id ? { ...v, status: "read", readAt: Date.now() } : v));
      } catch (error) {
        toast.error(errorText(error));
      } finally {
        setPendingId(null);
      }
    }
  };

  const handleArchive = async (inquiry: Inquiry) => {
    setPendingId(inquiry._id);
    try {
      await archive({ id: inquiry._id });
      toast.success("تمت أرشفة الرسالة");
      setViewing((v) => (v && v._id === inquiry._id ? { ...v, status: "archived" } : v));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const handleUnarchive = async (inquiry: Inquiry) => {
    setPendingId(inquiry._id);
    try {
      await unarchive({ id: inquiry._id });
      toast.success("تمت استعادة الرسالة");
      setViewing((v) => (v && v._id === inquiry._id ? { ...v, status: "read", readAt: Date.now() } : v));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const handleToggleRead = async (inquiry: Inquiry) => {
    setPendingId(inquiry._id);
    try {
      if (inquiry.status === "new") {
        await markRead({ id: inquiry._id });
        toast.success("تم تحديدها كمقروءة");
      } else if (inquiry.status === "read") {
        await markUnread({ id: inquiry._id });
        toast.success("تم تحديدها كجديدة");
      }
      setViewing((v) => (v && v._id === inquiry._id ? { ...v, status: inquiry.status === "new" ? "read" : "new" } : v));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const handleDelete = async (inquiry: Inquiry) => {
    setPendingId(inquiry._id);
    try {
      await remove({ id: inquiry._id });
      toast.success("تم حذف الرسالة نهائياً");
      setDeleting(null);
      setViewing((v) => (v && v._id === inquiry._id ? null : v));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const handleSaveNotes = async () => {
    if (!viewing) return;
    setSavingNotes(true);
    try {
      await saveNotes({ id: viewing._id, notes: replyNotes });
      toast.success("تم حفظ ملاحظات الرد");
      setViewing((v) => (v ? { ...v, replyNotes } : v));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSavingNotes(false);
    }
  };

  const handleCopy = async (phone: string) => {
    const ok = await copyPhone(phone);
    if (ok) toast.success("تم نسخ رقم الهاتف");
    else toast.error("تعذر النسخ");
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-grad text-white shadow-brand">
            <Inbox className="size-6" />
          </span>
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              الاستفسارات والرسائل
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {loading ? "جارٍ التحميل…" : `${inquiries.length} رسالة معروضة`}
            </p>
          </div>
        </div>
      </div>

      {/* Stats chips */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <Inbox className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">{stats?.total ?? "–"}</p>
              <p className="text-[11px] text-muted-foreground">إجمالي الرسائل</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <Mail className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">{countOf("new")}</p>
              <p className="text-[11px] text-muted-foreground">رسائل جديدة</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-gold/15 text-gold-deep">
              <MailOpen className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">{countOf("read")}</p>
              <p className="text-[11px] text-muted-foreground">مقروءة</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-ink/5 bg-white shadow-soft">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-xl bg-ink/8 text-ink/55">
              <Archive className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-black text-ink">{countOf("archived")}</p>
              <p className="text-[11px] text-muted-foreground">مؤرشفة</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search + tabs */}
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-ink/35" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث بالاسم، الهاتف، الموضوع أو نص الرسالة…"
            className="h-11 w-full rounded-2xl border border-ink/10 bg-white pr-11 pl-4 text-sm text-ink shadow-soft outline-none transition-all placeholder:text-ink/35 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
          />
        </div>
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          {statusTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all duration-200 ${
                statusFilter === tab.value
                  ? "bg-brand text-white shadow-brand"
                  : "border border-ink/10 bg-white text-ink/60 hover:border-brand/30 hover:text-brand-deep"
              }`}
            >
              {tab.label}
              <span
                className={`mr-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${
                  statusFilter === tab.value ? "bg-white/20 text-white" : "bg-mist text-ink/50"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-ink/5 bg-white py-24">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-brand" />
            جارٍ تحميل الرسائل…
          </div>
        </div>
      ) : inquiries.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-ink/15 bg-white px-6 py-20 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-brand/10">
            <Mail className="size-8 text-brand-deep" />
          </span>
          <div>
            <p className="font-display text-lg font-extrabold text-ink">لا توجد رسائل</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              {debounced || statusFilter !== "all"
                ? "لا توجد رسائل تطابق البحث أو الفلتر الحالي."
                : "عندما يرسل العملاء رسائل من صفحة التواصل في المتجر، ستظهر هنا فوراً."}
            </p>
          </div>
        </div>
      ) : (
        <Card className="overflow-hidden rounded-3xl border-ink/5 bg-white shadow-soft">
          <div className="divide-y divide-ink/5">
            {inquiries.map((inquiry) => {
              const meta = inquiryStatusMeta(inquiry.status);
              return (
                <div
                  key={inquiry._id}
                  className={`flex cursor-pointer flex-col gap-3 p-4 transition-colors hover:bg-mist/60 sm:flex-row sm:items-center ${
                    inquiry.status === "new" ? "bg-brand/3" : ""
                  }`}
                  onClick={() => openInquiry(inquiry)}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
                        inquiry.status === "new"
                          ? "bg-brand-grad text-white"
                          : "bg-mist text-ink/50"
                      }`}
                    >
                      <User className="size-4.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {inquiry.status === "new" && (
                          <span className="size-2 shrink-0 rounded-full bg-brand" />
                        )}
                        <p className={`truncate text-sm font-bold text-ink ${inquiry.status === "new" ? "font-extrabold" : ""}`}>
                          {inquiry.subject}
                        </p>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {inquiry.name} · <span dir="ltr">{inquiry.phone}</span> · {formatInquiryDateTime(inquiry._creationTime)}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-ink/55">{inquiry.message}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 sm:flex-col sm:items-end lg:flex-row">
                    <StatusBadge status={inquiry.status} />
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleToggleRead(inquiry)}
                        aria-label={inquiry.status === "read" ? "تحديد كجديدة" : "تحديد كمقروءة"}
                        disabled={pendingId !== null}
                        className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-gold/10 hover:text-gold-deep"
                      >
                        {inquiry.status === "read" ? <RotateCcw className="size-4" /> : <CheckCheck className="size-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => (inquiry.status === "archived" ? handleUnarchive(inquiry) : handleArchive(inquiry))}
                        aria-label={inquiry.status === "archived" ? "استعادة" : "أرشفة"}
                        disabled={pendingId !== null}
                        className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-ink/8 hover:text-ink/80"
                      >
                        {inquiry.status === "archived" ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(inquiry)}
                        aria-label="حذف"
                        disabled={pendingId !== null}
                        className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-brand/10 hover:text-brand"
                      >
                        <Trash2 className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openInquiry(inquiry)}
                        aria-label="عرض"
                        className="flex size-8 items-center justify-center rounded-full text-ink/50 transition-colors hover:bg-brand/10 hover:text-brand"
                      >
                        <Eye className="size-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Detail dialog */}
      <Dialog open={viewing !== null} onOpenChange={(o) => !o && setViewing(null)}>
        {viewing && (
          <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-3xl border border-ink/5 bg-white p-0 shadow-lift">
            <div className="border-b border-ink/5 p-6">
              <DialogHeader className="text-start">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-grad text-base font-extrabold text-white">
                    {viewing.name.trim().charAt(0) || "؟"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <DialogTitle className="font-display text-lg font-extrabold text-ink">
                      {viewing.subject}
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                      {viewing.name} · {formatInquiryDateTime(viewing._creationTime)}
                    </DialogDescription>
                  </div>
                  <StatusBadge status={viewing.status} />
                </div>
              </DialogHeader>
            </div>

            <div className="grid gap-5 p-6">
              {/* Message */}
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                <p className="font-display mb-2 text-sm font-extrabold text-ink">الرسالة</p>
                <p className="whitespace-pre-wrap text-sm leading-7 text-ink/75">{viewing.message}</p>
              </div>

              {/* Contact actions */}
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={waInquiryLink(viewing)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#25d366]/30 bg-[#25d366]/5 py-2.5 text-xs font-bold text-[#1da851] transition-colors hover:bg-[#25d366]/15"
                >
                  <MessageCircle className="size-3.5" />
                  واتساب
                </a>
                <a
                  href={`tel:${viewing.phone}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-ink/10 bg-white py-2.5 text-xs font-bold text-ink/70 transition-colors hover:border-brand/30 hover:text-brand-deep"
                >
                  <Phone className="size-3.5" />
                  اتصال
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy(viewing.phone)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-ink/10 bg-white py-2.5 text-xs font-bold text-ink/70 transition-colors hover:border-gold/40 hover:text-gold-deep"
                >
                  <Copy className="size-3.5" />
                  نسخ الرقم
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleRead(viewing)}
                  disabled={pendingId !== null}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-ink/10 bg-white py-2.5 text-xs font-bold text-ink/70 transition-colors hover:border-brand/30 hover:text-brand-deep"
                >
                  {viewing.status === "read" ? (
                    <>
                      <RotateCcw className="size-3.5" />
                      تحديد كجديدة
                    </>
                  ) : viewing.status === "archived" ? (
                    <>
                      <ArchiveRestore className="size-3.5" />
                      استعادة
                    </>
                  ) : (
                    <>
                      <CheckCheck className="size-3.5" />
                      تحديد كمقروءة
                    </>
                  )}
                </button>
              </div>

              {/* Reply notes */}
              <div className="rounded-2xl border border-ink/5 bg-mist p-5">
                <p className="font-display mb-2 flex items-center gap-2 text-sm font-extrabold text-ink">
                  <NotebookPen className="size-4 text-gold-deep" />
                  ملاحظات الرد (خاصة)
                </p>
                <textarea
                  value={replyNotes}
                  onChange={(e) => setReplyNotes(e.target.value)}
                  rows={3}
                  placeholder="مثال: تم الاتصال بالعميل والرد على استفساره…"
                  className="w-full resize-none rounded-2xl border border-ink/10 bg-white p-3 text-sm text-ink shadow-soft outline-none transition-all placeholder:text-ink/35 focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
                />
                <Button
                  type="button"
                  className="mt-3 w-full gap-2 rounded-full bg-brand text-white shadow-brand hover:bg-brand-deep"
                  disabled={savingNotes || replyNotes === (viewing.replyNotes ?? "")}
                  onClick={handleSaveNotes}
                >
                  {savingNotes ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  حفظ ملاحظات الرد
                </Button>
              </div>
            </div>

            <div className="flex gap-2 p-6 pt-0">
              {viewing.status !== "archived" ? (
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 gap-2 rounded-full border-ink/10 text-ink/70 hover:border-ink/30"
                  onClick={() => handleArchive(viewing)}
                >
                  <Archive className="size-4" />
                  أرشفة
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 gap-2 rounded-full border-ink/10 text-ink/70 hover:border-ink/30"
                  onClick={() => handleUnarchive(viewing)}
                >
                  <ArchiveRestore className="size-4" />
                  استعادة
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                className="flex-1 gap-2 rounded-full border-brand/30 text-brand hover:bg-brand hover:text-white"
                onClick={() => setDeleting(viewing)}
              >
                <Trash2 className="size-4" />
                حذف نهائي
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={deleting !== null} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent className="rounded-3xl border border-ink/5 bg-white shadow-lift">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-lg font-extrabold text-ink">
              حذف الرسالة نهائياً؟
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground">
              {deleting
                ? `سيتم حذف «${deleting.subject}» من ${deleting.name} نهائياً ولا يمكن التراجع.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">إلغاء</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-brand text-white hover:bg-brand-deep"
              onClick={() => deleting && handleDelete(deleting)}
            >
              {pendingId === deleting?._id ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Trash2 className="size-4" />
              )}
              نعم، احذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
