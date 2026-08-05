/**
 * Shared role model for the Tel Baghdad store.
 *
 * Imported by BOTH the Convex backend (src/convex/*) and the React frontend,
 * so this file must stay free of any convex-only imports (no `convex/*`
 * packages, no `./_generated/*`). Keep it plain TypeScript.
 */

export const ROLES = {
  /** Regular store customer. No admin access. */
  USER: "user",
  /** Full access: every section, plus managing users & roles. */
  SUPER_ADMIN: "super_admin",
  /** Manages products, orders and customers. */
  ADMIN: "admin",
  /** Limited access: orders and customer inquiries only. */
  EMPLOYEE: "employee",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

/** Every role that may enter the private admin dashboard. */
export const STAFF_ROLES: readonly Role[] = [
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.EMPLOYEE,
];

export type StaffRole = (typeof STAFF_ROLES)[number];

export function isStaffRole(role: Role | null | undefined): role is StaffRole {
  return !!role && (STAFF_ROLES as readonly Role[]).includes(role);
}

export const ROLE_LABELS: Record<Role, string> = {
  [ROLES.USER]: "عميل",
  [ROLES.SUPER_ADMIN]: "مدير عام",
  [ROLES.ADMIN]: "مشرف",
  [ROLES.EMPLOYEE]: "موظف",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  [ROLES.USER]: "حساب تسوق عادي في المتجر — بدون أي صلاحيات إدارية.",
  [ROLES.SUPER_ADMIN]:
    "صلاحيات كاملة: كل الأقسام + إدارة المستخدمين والأدوار.",
  [ROLES.ADMIN]:
    "إدارة المنتجات والطلبات والعملاء والاستفسارات ومحتوى الموقع والكوبونات والتقسيط والصيانة والضمان.",
  [ROLES.EMPLOYEE]:
    "صلاحية محدودة: متابعة الطلبات والاستفسارات وطلبات التقسيط والصيانة المسندة إليه فقط.",
};

/** Sections of the private admin dashboard. */
export type AdminSection =
  | "overview"
  | "products"
  | "orders"
  | "customers"
  | "coupons"
  | "inquiries"
  | "installments"
  | "repairs"
  | "warranties"
  | "cms"
  | "employees"
  | "settings";

/**
 * Canonical, ordered list of every admin section. Keys are English only —
 * these strings are used as database keys for stored permissions, so they
 * must never be localized. Arabic labels live in SECTION_LABELS below.
 */
export const ADMIN_SECTIONS: readonly AdminSection[] = [
  "overview",
  "products",
  "orders",
  "installments",
  "repairs",
  "warranties",
  "customers",
  "inquiries",
  "coupons",
  "cms",
  "employees",
  "settings",
];

/** Arabic UI labels for each admin section (display text only). */
export const SECTION_LABELS: Record<AdminSection, string> = {
  overview: "لوحة التحكم",
  products: "المنتجات",
  orders: "الطلبات",
  installments: "طلبات التقسيط",
  repairs: "الصيانة",
  warranties: "الضمان",
  customers: "العملاء",
  inquiries: "الرسائل والاستفسارات",
  coupons: "الكوبونات والخصومات",
  cms: "إدارة محتوى الموقع",
  employees: "فريق العمل",
  settings: "الإعدادات",
};

/**
 * Roles whose permission switches are managed inside Team Management.
 * Super Admin is deliberately excluded: it always has every permission,
 * so its switches are hidden in the UI.
 */
export const PERMISSION_ROLES: readonly Role[] = [
  ROLES.ADMIN,
  ROLES.EMPLOYEE,
];

/** Which roles may access each section. */
export const SECTION_PERMISSIONS: Record<AdminSection, readonly Role[]> = {
  overview: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE],
  products: [ROLES.SUPER_ADMIN, ROLES.ADMIN],
  orders: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE],
  customers: [ROLES.SUPER_ADMIN, ROLES.ADMIN],
  coupons: [ROLES.SUPER_ADMIN, ROLES.ADMIN],
  inquiries: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE],
  // Installment requests: Super Admin & Admin manage everything; Employees
  // may view only the requests assigned to them (enforced server-side too).
  installments: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE],
  // Repairs: Super Admin & Admin manage everything; Employees may view only
  // the repairs assigned to them as technicians (enforced server-side too).
  repairs: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE],
  // Warranties: Super Admin & Admin manage everything; Employees may view
  // warranties and process the claims assigned to them (enforced server-side).
  warranties: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EMPLOYEE],
  cms: [ROLES.SUPER_ADMIN, ROLES.ADMIN],
  employees: [ROLES.SUPER_ADMIN],
  settings: [ROLES.SUPER_ADMIN],
};

export function hasSectionAccess(
  role: Role | null | undefined,
  section: AdminSection,
): boolean {
  if (!isStaffRole(role)) return false;
  return (SECTION_PERMISSIONS[section] as readonly Role[]).includes(role);
}
