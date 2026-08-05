import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  ROLES,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  SECTION_LABELS,
  type AdminSection,
  type Role,
} from "@/convex/roles";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQuery } from "convex/react";
import {
  Activity,
  Calendar,
  Crown,
  Eye,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Package,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  ShieldUser,
  ShoppingCart,
  UserCircle,
  UserMinus,
  UserPlus,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

const ALL_ROLE_OPTIONS: Role[] = [
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.EMPLOYEE,
  ROLES.USER,
];

function errorText(error: unknown): string {
  const data = (error as { data?: unknown } | null)?.data;
  if (typeof data === "string" && data.length > 0) return data;
  if (error instanceof Error && error.message) return error.message;
  return "حدث خطأ، حاول مرة أخرى";
}

/* ------------------------------------------------------------------ */
/*  Add Employee Dialog                                                */
/* ------------------------------------------------------------------ */

function AddEmployeeDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const addEmployee = useMutation(api.employees.addEmployee);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [role, setRole] = useState<Role>(ROLES.EMPLOYEE);
  const [pending, setPending] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("يرجى إدخال اسم الموظف");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error("يرجى إدخال بريد إلكتروني صحيح");
      return;
    }
    setPending(true);
    try {
      const result = await addEmployee({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        jobTitle: jobTitle.trim() || undefined,
        role,
      });
      if (result.created) {
        toast.success("تم إضافة الموظف بنجاح");
      } else {
        toast.success("تم ترقية المستخدم إلى موظف");
      }
      onOpenChange(false);
      setName("");
      setEmail("");
      setPhone("");
      setJobTitle("");
      setRole(ROLES.EMPLOYEE);
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <UserPlus className="size-4.5" />
            </span>
            إضافة موظف جديد
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold text-ink/60">الاسم الكامل *</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: أحمد محمد"
              className="mt-1 h-11 w-full rounded-xl border border-ink/10 bg-white px-3 text-sm font-bold text-ink outline-none transition-colors focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-ink/60">البريد الإلكتروني *</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="employee@example.com"
              className="mt-1 h-11 w-full rounded-xl border border-ink/10 bg-white px-3 text-sm font-bold text-ink outline-none transition-colors focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-ink/60">رقم الهاتف</span>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="07XXXXXXXXX"
                className="mt-1 h-11 w-full rounded-xl border border-ink/10 bg-white px-3 text-sm font-bold text-ink outline-none transition-colors focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-ink/60">المسمى الوظيفي</span>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="مثال: مدير مبيعات"
                className="mt-1 h-11 w-full rounded-xl border border-ink/10 bg-white px-3 text-sm font-bold text-ink outline-none transition-colors focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-ink/60">الدور *</span>
            <Select value={role} onValueChange={(v) => setRole(v as Role)}>
              <SelectTrigger className="mt-1 h-11 w-full rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ROLES.ADMIN} className="text-xs">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="size-3.5 text-brand" />
                    مشرف
                  </div>
                </SelectItem>
                <SelectItem value={ROLES.EMPLOYEE} className="text-xs">
                  <div className="flex items-center gap-2">
                    <ShieldUser className="size-3.5 text-ink/60" />
                    موظف
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </label>
          <div className="rounded-2xl bg-amber-50/80 p-3 text-xs leading-5 text-amber-800">
            <strong>ملاحظة:</strong> الموظف سيستخدم البريد الإلكتروني أعلاه لتسجيل الدخول عبر OTP. لا حاجة لإنشاء كلمة مرور.
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-full text-xs"
            >
              إلغاء
            </Button>
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={pending}
              className="gap-1.5 rounded-full bg-brand text-xs font-bold text-white"
            >
              {pending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <UserPlus className="size-3.5" />
              )}
              إضافة الموظف
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/*  Employee Profile Dialog                                            */
/* ------------------------------------------------------------------ */

function EmployeeProfileDialog({
  staffId,
  open,
  onOpenChange,
}: {
  staffId: Id<"users"> | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const profile = useQuery(
    api.employees.getProfile,
    staffId ? { staffId } : "skip",
  );
  const updateProfile = useMutation(api.employees.updateProfile);
  const suspend = useMutation(api.employees.suspend);
  const activate = useMutation(api.employees.activate);
  const changeRole = useMutation(api.employees.changeRole);
  const resetEmail = useMutation(api.employees.resetEmail);

  const [editMode, setEditMode] = useState(false);
  const [jobTitle, setJobTitle] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (open && profile) {
      setJobTitle(profile.staff.jobTitle ?? "");
      setPhone(profile.staff.phone ?? "");
      setAddress(profile.staff.address ?? "");
      setNotes(profile.staff.notes ?? "");
      setNewEmail(profile.staff.email ?? "");
      setEditMode(false);
    }
  }, [open, profile]);

  const handleSave = async () => {
    if (!staffId) return;
    setPending(true);
    try {
      await updateProfile({
        staffId,
        jobTitle: jobTitle || undefined,
        phone: phone || undefined,
        address: address || undefined,
        notes: notes || undefined,
      });
      toast.success("تم تحديث بيانات الموظف");
      setEditMode(false);
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setPending(false);
    }
  };

  const handleSuspend = async () => {
    if (!staffId) return;
    setPending(true);
    try {
      await suspend({ staffId });
      toast.success("تم تعليق حساب الموظف");
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setPending(false);
    }
  };

  const handleActivate = async () => {
    if (!staffId) return;
    setPending(true);
    try {
      await activate({ staffId });
      toast.success("تم إعادة تفعيل حساب الموظف");
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setPending(false);
    }
  };

  const handleResetEmail = async () => {
    if (!staffId) return;
    const email = newEmail.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("يرجى إدخال بريد إلكتروني صحيح");
      return;
    }
    setPending(true);
    try {
      await resetEmail({ staffId, email });
      toast.success("تم تحديث البريد الإلكتروني");
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setPending(false);
    }
  };

  const handleRoleChange = async (newRole: string) => {
    if (!staffId) return;
    setPending(true);
    try {
      await changeRole({ staffId, role: newRole as Role });
      toast.success("تم تغيير الدور");
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setPending(false);
    }
  };

  if (!profile) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>ملف الموظف</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center py-12">
            <Loader2 className="size-6 animate-spin text-brand" />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const { staff, stats } = profile;
  const initials =
    (staff.name ?? staff.email ?? "م").trim().slice(0, 2).toUpperCase() || "م";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <Avatar className="size-10 ring-2 ring-gold/40">
              <AvatarImage
                src={staff.image ?? undefined}
                alt={staff.name ?? ""}
              />
              <AvatarFallback className="bg-brand-grad text-xs font-extrabold text-white">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-base font-extrabold text-ink">
                {staff.name ?? "بدون اسم"}
              </p>
              <p className="text-xs text-muted-foreground">{staff.email}</p>
            </div>
          </DialogTitle>
        </DialogHeader>

        {/* Profile Info */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-ink/5 bg-white p-4">
            <h4 className="flex items-center gap-2 text-xs font-bold text-ink/70">
              <UserCircle className="size-3.5 text-brand" />
              المعلومات الشخصية
            </h4>
            {editMode ? (
              <div className="space-y-3">
                <label className="block">
                  <span className="text-xs font-semibold text-ink/60">
                    المسمى الوظيفي
                  </span>
                  <input
                    type="text"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-ink/10 bg-white px-3 text-sm font-bold text-ink outline-none transition-colors focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-ink/60">
                    رقم الهاتف
                  </span>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-ink/10 bg-white px-3 text-sm font-bold text-ink outline-none transition-colors focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-ink/60">
                    العنوان
                  </span>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-ink/10 bg-white px-3 text-sm font-bold text-ink outline-none transition-colors focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-ink/60">
                    ملاحظات
                  </span>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-ink/10 bg-white px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
                  />
                </label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSave}
                    disabled={pending}
                    className="gap-1.5 rounded-full bg-brand text-xs font-bold text-white"
                  >
                    {pending ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <Save className="size-3" />
                    )}
                    حفظ
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditMode(false)}
                    className="gap-1.5 rounded-full text-xs"
                  >
                    إلغاء
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">المسمى الوظيفي</span>
                  <span className="font-bold text-ink">
                    {staff.jobTitle ?? "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">رقم الهاتف</span>
                  <span className="font-bold text-ink" dir="ltr">
                    {staff.phone ?? "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">العنوان</span>
                  <span className="font-bold text-ink">
                    {staff.address ?? "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">تاريخ الانضمام</span>
                  <span className="font-bold text-ink">
                    {new Date(staff.joined).toLocaleDateString("ar-IQ", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">آخر تسجيل دخول</span>
                  <span className="font-bold text-ink">
                    {staff.lastLogin
                      ? new Date(staff.lastLogin).toLocaleDateString("ar-IQ", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">الحالة</span>
                  <Badge
                    variant="outline"
                    className={
                      staff.isSuspended
                        ? "rounded-full border-brand/30 bg-brand/10 text-[10px] font-bold text-brand"
                        : "rounded-full border-emerald-500/30 bg-emerald-500/10 text-[10px] font-bold text-emerald-600"
                    }
                  >
                    {staff.isSuspended ? "موقوف" : "نشط"}
                  </Badge>
                </div>
                {staff.notes && (
                  <div className="pt-2 border-t border-ink/5">
                    <span className="text-xs font-semibold text-ink/60">
                      ملاحظات
                    </span>
                    <p className="mt-1 text-sm leading-5 text-ink/80">
                      {staff.notes}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Stats */}
          <div className="space-y-3 rounded-2xl border border-ink/5 bg-white p-4">
            <h4 className="flex items-center gap-2 text-xs font-bold text-ink/70">
              <Activity className="size-3.5 text-brand" />
              الإحصائيات
            </h4>
            <div className="grid grid-cols-2 gap-2">
              {[
                {
                  label: "طلبات تمت معالجتها",
                  value: stats.ordersProcessed,
                  icon: ShoppingCart,
                },
                {
                  label: "عملاء تمت خدمتهم",
                  value: stats.customersServed,
                  icon: Users,
                },
                {
                  label: "منتجات مضافة",
                  value: stats.productsAdded,
                  icon: Package,
                },
                {
                  label: "منتجات معدلة",
                  value: stats.productsEdited,
                  icon: Pencil,
                },
                {
                  label: "طلبات صيانة",
                  value: stats.repairsHandled,
                  icon: Wrench,
                },
                {
                  label: "رسائل مجاب عنها",
                  value: stats.messagesAnswered,
                  icon: Mail,
                },
              ].map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className="flex items-center gap-2 rounded-xl bg-mist/80 p-2.5"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand/8 text-brand">
                    <Icon className="size-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] leading-tight text-muted-foreground">
                      {label}
                    </p>
                    <p className="text-sm font-black text-ink">
                      {value.toLocaleString("en-US")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Admin Actions */}
        <div className="space-y-3 rounded-2xl border border-ink/5 bg-white p-4">
          <h4 className="flex items-center gap-2 text-xs font-bold text-ink/70">
            إجراءات الإدارة
          </h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {staff.isSuspended ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleActivate}
                disabled={pending}
                className="gap-1.5 rounded-full border-emerald-500/30 text-emerald-600 hover:bg-emerald-50"
              >
                <UserPlus className="size-3.5" />
                إعادة تفعيل الحساب
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSuspend}
                disabled={pending}
                className="gap-1.5 rounded-full border-brand/20 text-brand hover:bg-brand/5"
              >
                <UserMinus className="size-3.5" />
                تعليق الحساب
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditMode(!editMode)}
              className="gap-1.5 rounded-full"
            >
              <Pencil className="size-3.5" />
              تعديل المعلومات
            </Button>

            <Select
              value={staff.role ?? ROLES.USER}
              onValueChange={handleRoleChange}
              disabled={pending}
            >
              <SelectTrigger className="h-9 rounded-xl text-xs" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ALL_ROLE_OPTIONS.map((role) => (
                  <SelectItem key={role} value={role} className="text-xs">
                    {ROLE_LABELS[role]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex items-center gap-2">
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="البريد الجديد"
                className="h-9 flex-1 rounded-xl border border-ink/10 bg-white px-3 text-xs text-ink outline-none transition-colors focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleResetEmail}
                disabled={pending}
                className="gap-1 rounded-full text-xs"
              >
                <RefreshCw className="size-3" />
                تغيير
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/*  Delete Confirmation Dialog                                         */
/* ------------------------------------------------------------------ */

function DeleteEmployeeDialog({
  staffId,
  staffName,
  open,
  onOpenChange,
  onDeleted,
}: {
  staffId: Id<"users"> | null;
  staffName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}) {
  const removeEmployee = useMutation(api.employees.removeEmployee);
  const [pending, setPending] = useState(false);

  const handleDelete = async () => {
    if (!staffId) return;
    setPending(true);
    try {
      await removeEmployee({ staffId });
      toast.success("تم حذف الموظف من النظام");
      onOpenChange(false);
      onDeleted();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-brand">
            <UserMinus className="size-4.5" />
            حذف الموظف
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm leading-6 text-ink/80">
            هل أنت متأكد من حذف الموظف <strong>{staffName}</strong> من النظام؟
            <br />
            سيتم تحويل الحساب إلى مستخدم عادي ولن يتمكن من الوصول إلى لوحة التحكم.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-full text-xs"
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={pending}
              className="gap-1.5 rounded-full text-xs"
            >
              {pending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <UserMinus className="size-3.5" />
              )}
              تأكيد الحذف
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/*  Permission Matrix                                                  */
/* ------------------------------------------------------------------ */

/** Groups the admin sections into logical modules for the permission matrix. */
const PERMISSION_GROUPS: { label: string; sections: AdminSection[] }[] = [
  {
    label: "الإدارة العامة",
    sections: ["overview", "employees", "settings"],
  },
  {
    label: "المتجر والمنتجات",
    sections: ["products", "orders", "customers", "coupons"],
  },
  {
    label: "الخدمات",
    sections: ["installments", "repairs", "warranties"],
  },
  {
    label: "التواصل",
    sections: ["inquiries"],
  },
  {
    label: "محتوى الموقع",
    sections: ["cms"],
  },
];

/**
 * A single permission toggle (module → section).
 *
 * Implementation notes:
 * - The track is `dir="ltr"` with flex `items-center`, so the thumb is always
 *   perfectly centered vertically — it can never sit lower than the track.
 * - Sliding uses `translate-x` (a compositor-only transform) instead of
 *   animating `right`, keeping the animation at 60 FPS with zero layout work.
 * - Both the thumb transform and the track background colour transition with
 *   the same 300ms ease-in-out for a native iOS/Android feel.
 * - Fixed track/thumb sizes and a `shrink-0` thumb mean identical size,
 *   spacing and alignment across every row, with no layout shift on toggle.
 */
function PermissionSwitch({
  checked,
  disabled,
  onToggle,
}: {
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      dir="ltr"
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full px-0.5",
        "transition-colors duration-300 ease-in-out",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white",
        disabled
          ? "cursor-not-allowed bg-mist opacity-60"
          : checked
            ? "cursor-pointer bg-brand shadow-brand"
            : "cursor-pointer bg-ink/15 hover:bg-ink/25",
      )}
    >
      <span
        className={cn(
          "pointer-events-none block size-5 shrink-0 rounded-full bg-white",
          "shadow-[0_1px_2px_rgba(0,0,0,0.18),0_2px_6px_rgba(0,0,0,0.12)]",
          "transition-transform duration-300 ease-in-out will-change-transform",
          checked && "translate-x-5",
        )}
      />
    </button>
  );
}

/**
 * Interactive permission matrix — rendered only for the Super Admin.
 * Admin & Employee rows have live switches; the Super Admin row is locked
 * (it always has every permission and its switches are hidden).
 */
function PermissionMatrix() {
  const permissions = useQuery(api.employees.getPermissions);
  const updatePermission = useMutation(api.employees.updatePermission);
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const handleToggle = async (role: Role, section: AdminSection, allowed: boolean) => {
    setPendingKey(`${role}:${section}`);
    try {
      await updatePermission({ role, section, allowed });
      toast.success(
        allowed
          ? `تم منح صلاحية «${SECTION_LABELS[section]}» لـ ${ROLE_LABELS[role]}`
          : `تم سحب صلاحية «${SECTION_LABELS[section]}» من ${ROLE_LABELS[role]}`,
      );
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setPendingKey(null);
    }
  };

  if (!permissions) {
    return (
      <Card className="rounded-3xl border-ink/5 bg-white shadow-soft">
        <CardContent className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-brand" />
          جارٍ تحميل الصلاحيات…
        </CardContent>
      </Card>
    );
  }

  const { sections, roles, permissions: byRole } = permissions;

  return (
    <Card className="overflow-hidden rounded-3xl border-ink/5 bg-white shadow-soft">
      <CardContent className="p-0">
        <div className="border-b border-ink/5 bg-mist/50 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold/12 text-gold-deep ring-1 ring-gold/30">
              <ShieldCheck className="size-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-extrabold text-ink">
                مصفوفة الصلاحيات
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                فعّل أو عطّل وصول كل دور لكل وحدة — المدير العام يملك كل الصلاحيات تلقائياً
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-ink/10 bg-mist/30 text-right">
                <th className="p-3 pr-5 text-xs font-bold text-muted-foreground">
                  الوحدة / القسم
                </th>
                {roles.map((r) => (
                  <th
                    key={r.role}
                    className="p-3 text-center text-xs font-bold"
                  >
                    <span
                      className={
                        r.role === ROLES.SUPER_ADMIN
                          ? "text-gold-deep"
                          : r.role === ROLES.ADMIN
                            ? "text-brand"
                            : "text-ink/70"
                      }
                    >
                      {r.label}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_GROUPS.map((group) => (
                <Fragment key={group.label}>
                  <tr className="border-b border-ink/5 bg-mist/40">
                    <td
                      colSpan={roles.length + 1}
                      className="px-5 py-2 text-xs font-extrabold text-ink/70"
                    >
                      {group.label}
                    </td>
                  </tr>
                  {group.sections.map((section) => (
                    <tr
                      key={section}
                      className="border-b border-ink/5 transition-colors hover:bg-mist/30"
                    >
                      <td className="px-5 py-2.5 font-bold text-ink/80">
                        {SECTION_LABELS[section]}
                      </td>
                      {roles.map((r) => {
                        const isSuper = r.role === ROLES.SUPER_ADMIN;
                        const checked = isSuper
                          ? true
                          : !!byRole[r.role]?.[section];
                        const key = `${r.role}:${section}`;
                        const pending = pendingKey === key;
                        return (
                          <td key={key} className="p-3 text-center">
                            {isSuper ? (
                              <Crown className="mx-auto size-4 text-gold-deep" />
                            ) : pending ? (
                              <Loader2 className="mx-auto size-4 animate-spin text-brand" />
                            ) : (
                              <div className="flex items-center justify-center">
                                <PermissionSwitch
                                  checked={checked}
                                  onToggle={() =>
                                    handleToggle(r.role, section, !checked)
                                  }
                                />
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Employees Page                                                */
/* ------------------------------------------------------------------ */

const ROLE_CARDS: {
  role: Role;
  icon: typeof Crown;
  accent: string;
}[] = [
  {
    role: ROLES.SUPER_ADMIN,
    icon: Crown,
    accent: "bg-gold/15 text-gold-deep ring-1 ring-gold/30",
  },
  {
    role: ROLES.ADMIN,
    icon: ShieldCheck,
    accent: "bg-brand/10 text-brand ring-1 ring-brand/20",
  },
  {
    role: ROLES.EMPLOYEE,
    icon: ShieldUser,
    accent: "bg-ink/5 text-ink/70 ring-1 ring-ink/10",
  },
];

export default function AdminEmployees() {
  const { user: me } = useAuth();
  const staffData = useQuery(api.employees.listStaff);
  const setUserRole = useMutation(api.admin.setUserRole);
  const [pendingId, setPendingId] = useState<Id<"users"> | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<Id<"users"> | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: Id<"users">; name: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<Role | "all">("all");

  const isSuperAdmin = me?.role === ROLES.SUPER_ADMIN;

  const filteredStaff = useMemo(() => {
    const all = staffData?.staff ?? [];
    const q = searchQuery.trim().toLowerCase();
    return all.filter((s) => {
      if (roleFilter !== "all" && s.role !== roleFilter) return false;
      if (q) {
        const hay =
          `${s.name ?? ""} ${s.email ?? ""} ${s.jobTitle ?? ""} ${s.phone ?? ""} ${s.role ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [staffData, searchQuery, roleFilter]);

  const handleRoleChange = async (userId: Id<"users">, role: Role) => {
    setPendingId(userId);
    try {
      await setUserRole({ userId, role });
      toast.success("تم تحديث الدور بنجاح");
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setPendingId(null);
    }
  };

  const openProfile = (staffId: Id<"users">) => {
    setSelectedStaff(staffId);
    setProfileOpen(true);
  };

  const openDelete = (staffId: Id<"users">, name: string) => {
    setDeleteTarget({ id: staffId, name });
    setDeleteOpen(true);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-grad text-white shadow-brand">
            <Users className="size-6" />
          </span>
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              فريق العمل
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              إدارة الموظفين والأدوار والصلاحيات
            </p>
          </div>
        </div>
        {isSuperAdmin && (
          <Button
            type="button"
            onClick={() => setAddOpen(true)}
            className="gap-1.5 rounded-full bg-brand px-5 text-sm font-bold text-white shadow-brand hover:bg-brand-deep"
          >
            <Plus className="size-4" />
            إضافة موظف
          </Button>
        )}
      </div>

      {/* Search & filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم، البريد، الهاتف، المسمى الوظيفي أو الدور..."
            className="h-11 w-full rounded-xl border border-ink/10 bg-white px-4 pr-10 text-sm text-ink outline-none transition-colors focus:border-brand/40 focus:ring-2 focus:ring-brand/15"
          />
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        </div>
        <Select
          value={roleFilter}
          onValueChange={(v) => setRoleFilter(v as Role | "all")}
        >
          <SelectTrigger className="h-11 w-full rounded-xl sm:w-44" size="sm">
            <SelectValue placeholder="كل الأدوار" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">
              كل الأدوار
            </SelectItem>
            {ALL_ROLE_OPTIONS.filter((r) => r !== ROLES.USER).map((role) => (
              <SelectItem key={role} value={role} className="text-xs">
                {ROLE_LABELS[role]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Role stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {ROLE_CARDS.map(({ role, icon: Icon, accent }) => {
          const count =
            staffData?.staff.filter((s) => s.role === role).length ?? 0;
          return (
            <div
              key={role}
              className="rounded-2xl border border-ink/5 bg-white p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-brand/20"
            >
              <span
                className={`flex size-11 items-center justify-center rounded-xl ${accent}`}
              >
                <Icon className="size-5" />
              </span>
              <p className="font-display mt-4 text-base font-extrabold text-ink">
                {ROLE_LABELS[role]}
              </p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {ROLE_DESCRIPTIONS[role]}
              </p>
              <p className="mt-2 text-xs font-bold text-brand">{count} أعضاء</p>
            </div>
          );
        })}
      </div>

      {/* Staff directory table */}
      <Card className="rounded-3xl border-ink/5 bg-white shadow-soft">
        <CardContent className="p-2 sm:p-3">
          {!staffData ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="size-5 animate-spin text-brand" />
            </div>
          ) : filteredStaff.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <Users className="mx-auto mb-3 size-8 text-muted-foreground/50" />
              <p className="text-sm font-bold text-ink/60">
                لا يوجد موظفون مطابقون للبحث
              </p>
              {isSuperAdmin && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAddOpen(true)}
                  className="mt-4 gap-1.5 rounded-full text-xs font-bold text-brand"
                >
                  <UserPlus className="size-3.5" />
                  إضافة أول موظف
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-ink/10 text-right">
                    <th className="p-3 text-xs font-bold text-muted-foreground">الموظف</th>
                    <th className="p-3 text-xs font-bold text-muted-foreground">الدور</th>
                    <th className="p-3 text-xs font-bold text-muted-foreground">الحالة</th>
                    <th className="p-3 text-xs font-bold text-muted-foreground">تاريخ الانضمام</th>
                    <th className="p-3 text-xs font-bold text-muted-foreground">آخر تسجيل</th>
                    <th className="p-3 text-xs font-bold text-muted-foreground">إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStaff.map((s) => {
                    const isMe = s._id === me?._id;
                    const initials =
                      (s.name ?? s.email ?? "م").trim().slice(0, 2).toUpperCase() || "م";
                    const isSuspended =
                      s.suspendedAt !== undefined && s.suspendedAt !== null;
                    return (
                      <tr
                        key={s._id}
                        className="border-b border-ink/5 transition-colors hover:bg-mist/40"
                      >
                        <td className="p-3">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => openProfile(s._id)}
                              className="shrink-0"
                            >
                              <Avatar className="size-9 ring-2 ring-gold/30 transition-all hover:ring-gold/60">
                                <AvatarImage
                                  src={s.image ?? undefined}
                                  alt={s.name ?? ""}
                                />
                                <AvatarFallback className="bg-brand-grad text-[10px] font-extrabold text-white">
                                  {initials}
                                </AvatarFallback>
                              </Avatar>
                            </button>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => openProfile(s._id)}
                                className="block truncate text-sm font-extrabold text-ink transition-colors hover:text-brand"
                              >
                                {s.name ?? "بدون اسم"}
                                {isMe && (
                                  <span className="mr-1.5 text-[10px] font-bold text-gold-deep">
                                    (أنت)
                                  </span>
                                )}
                              </button>
                              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                                {s.jobTitle && <span>{s.jobTitle}</span>}
                                {s.phone && (
                                  <span dir="ltr" className="flex items-center gap-1">
                                    <Phone className="size-3" />
                                    {s.phone}
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-[11px] text-muted-foreground/70">
                                {s.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                              s.role === ROLES.SUPER_ADMIN
                                ? "bg-gold/12 text-gold-deep"
                                : s.role === ROLES.ADMIN
                                  ? "bg-brand/10 text-brand"
                                  : "bg-mist text-ink/70"
                            }`}
                          >
                            {s.role === ROLES.SUPER_ADMIN ? (
                              <Crown className="size-3" />
                            ) : s.role === ROLES.ADMIN ? (
                              <ShieldCheck className="size-3" />
                            ) : (
                              <ShieldUser className="size-3" />
                            )}
                            {ROLE_LABELS[s.role as keyof typeof ROLE_LABELS]}
                          </span>
                        </td>
                        <td className="p-3">
                          <Badge
                            variant="outline"
                            className={
                              isSuspended
                                ? "rounded-full border-brand/30 bg-brand/10 text-[10px] font-bold text-brand"
                                : "rounded-full border-emerald-500/30 bg-emerald-500/10 text-[10px] font-bold text-emerald-600"
                            }
                          >
                            {isSuspended ? "موقوف" : "نشط"}
                          </Badge>
                        </td>
                        <td className="p-3 text-sm text-muted-foreground">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="size-3.5 text-muted-foreground/60" />
                            {new Date(s.joined).toLocaleDateString("ar-IQ", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </div>
                        </td>
                        <td className="p-3 text-sm text-muted-foreground">
                          {s.lastLogin
                            ? new Date(s.lastLogin).toLocaleDateString("ar-IQ", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "—"}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => openProfile(s._id)}
                              className="gap-1 rounded-full text-xs font-bold"
                            >
                              <Eye className="size-3.5" />
                              الملف
                            </Button>
                            {!isMe && isSuperAdmin && (
                              <>
                                <Select
                                  value={s.role ?? ROLES.USER}
                                  disabled={pendingId !== null}
                                  onValueChange={(value) =>
                                    handleRoleChange(s._id, value as Role)
                                  }
                                >
                                  <SelectTrigger
                                    className="h-8 w-24 rounded-xl text-xs"
                                    size="sm"
                                  >
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {ALL_ROLE_OPTIONS.map((role) => (
                                      <SelectItem
                                        key={role}
                                        value={role}
                                        className="text-xs"
                                      >
                                        {ROLE_LABELS[role]}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    openDelete(s._id, s.name ?? "بدون اسم")
                                  }
                                  className="gap-1 rounded-full text-xs font-bold text-brand hover:bg-brand/5"
                                >
                                  <UserMinus className="size-3.5" />
                                  حذف
                                </Button>
                              </>
                            )}
                            {isMe && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                                <Lock className="size-3" />
                                أنت
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Permission matrix (Super Admin only — locked rows for Super Admin) */}
      {isSuperAdmin && <PermissionMatrix />}

      {/* Permission badges legend */}
      <Card className="rounded-3xl border-ink/5 bg-white shadow-soft">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold text-muted-foreground">
              صلاحيات الأدوار:
            </span>
            {[
              {
                role: ROLES.SUPER_ADMIN,
                label: "كل الوحدات + إدارة المستخدمين",
                cls: "bg-gold/12 text-gold-deep",
              },
              {
                role: ROLES.ADMIN,
                label: "المنتجات، الطلبات، العملاء، الرسائل، الضمان، التقسيط، الكوبونات، التقارير، لوحة التحكم",
                cls: "bg-brand/10 text-brand",
              },
              {
                role: ROLES.EMPLOYEE,
                label: "الطلبات، العملاء، الرسائل، الضمان، التقسيط، لوحة التحكم فقط",
                cls: "bg-mist text-ink/70",
              },
            ].map(({ role, label, cls }) => (
              <span
                key={role}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold ${cls}`}
              >
                {role === ROLES.SUPER_ADMIN ? (
                  <Crown className="size-3" />
                ) : role === ROLES.ADMIN ? (
                  <ShieldCheck className="size-3" />
                ) : (
                  <ShieldUser className="size-3" />
                )}
                {ROLE_LABELS[role]}: {label}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Dialogs */}
      <AddEmployeeDialog open={addOpen} onOpenChange={setAddOpen} />
      <EmployeeProfileDialog
        staffId={selectedStaff}
        open={profileOpen}
        onOpenChange={setProfileOpen}
      />
      <DeleteEmployeeDialog
        staffId={deleteTarget?.id ?? null}
        staffName={deleteTarget?.name ?? ""}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onDeleted={() => setDeleteTarget(null)}
      />
    </div>
  );
}
