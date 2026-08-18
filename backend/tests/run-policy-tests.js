// Authorization policy tests — the exact server-side rules the API layer
// (Phase 4+) will enforce. Pure JS: no DB, deterministic, mirrors the RBAC
// seed in 0002 and the ownership rules of the current Convex handlers.
import { randomUUID } from "node:crypto";

const ALL = Symbol("all");

// Mirrors 0002_seed_rbac.sql exactly.
const EMPLOYEE_PERMS = [
  "products.read",
  "orders.read", "orders.update",
  "customers.read",
  "inquiries.read", "inquiries.update",
  "repairs.read", "repairs.update", "repairs.assign", "repairs.reports",
  "installments.read", "installments.update",
  "warranties.read", "warranties.update",
  "coupons.read",
  "cms.read",
  "analytics.read",
  "files.read", "files.upload",
];
const ADMIN_FORBIDDEN = ["employees.read", "employees.create", "employees.update", "employees.suspend", "employees.roles", "employees.delete", "audit.read", "settings.manage"];
const ALL_PERMS = [
  ...EMPLOYEE_PERMS,
  "products.create", "products.update", "products.delete",
  "orders.settings",
  "customers.update",
  "inquiries.delete",
  "installments.assign",
  "warranties.assign",
  "coupons.create", "coupons.update", "coupons.delete",
  "cms.update",
  ...ADMIN_FORBIDDEN,
  "reports.read",
  "files.delete",
];

const ROLE_PERMS = {
  super_admin: ALL,
  admin: new Set(ALL_PERMS.filter((p) => !ADMIN_FORBIDDEN.includes(p))),
  employee: new Set(EMPLOYEE_PERMS),
  customer: new Set(),
};

function hasPermission(user, permission) {
  if (!user || !user.role) return false;
  const perms = ROLE_PERMS[user.role];
  if (!perms) return false;
  if (perms === ALL) return true;
  if (!perms.has(permission)) return false;
  if (user.role === "employee" && user.permissionOverrides) {
    const override = user.permissionOverrides[permission];
    if (override !== undefined) return override;
  }
  return true;
}

function isSuspended(user) {
  return Boolean(user.employee && user.employee.suspendedAt);
}

// Business resources whose files are staff-only. Everything else is a
// personal upload (avatar, repair photo submitted by the customer, ...).
const STAFF_FILE_KINDS = new Set(["installment", "repair", "product", "banner", "warranty", "order"]);

// Resource-level file access. A fileId/storageKey alone is never enough:
// permission + role + resource ownership are all checked before any URL is
// issued. Returns { allowed, reason }.
function canAccessFile(user, file, ctx) {
  if (!user) return { allowed: false, reason: "unauthenticated" };
  if (isSuspended(user)) return { allowed: false, reason: "suspended" };

  // Personal uploads (avatar / other): owner-only. Ownership alone grants
  // access — a customer must be able to read back the photos they submitted
  // without holding the staff `files.read` permission — and no one else may
  // read them even with files.read (knowing the fileId is never enough).
  if (!STAFF_FILE_KINDS.has(file.relatedKind)) {
    if (file.uploadedBy === user.id) return { allowed: true };
    return { allowed: false, reason: "not the file owner" };
  }

  if (!hasPermission(user, "files.read")) return { allowed: false, reason: "missing files.read" };

  switch (file.relatedKind) {
    case "installment": {
      const req = ctx.installments[file.relatedId];
      if (!req) return { allowed: false, reason: "resource not found" };
      if (user.role === "super_admin" || user.role === "admin") return { allowed: true };
      if (user.role === "employee") {
        return req.assignedTo === user.id
          ? { allowed: true }
          : { allowed: false, reason: "not assigned to this request" };
      }
      return { allowed: false, reason: "customers cannot read installment files" };
    }
    case "repair": {
      const req = ctx.repairs[file.relatedId];
      if (!req) return { allowed: false, reason: "resource not found" };
      if (user.role === "super_admin" || user.role === "admin") return { allowed: true };
      if (user.role === "employee") {
        return req.technicianId === user.id
          ? { allowed: true }
          : { allowed: false, reason: "not the assigned technician" };
      }
      return { allowed: false, reason: "customers cannot read repair files" };
    }
    case "product":
    case "banner":
    case "warranty":
    case "order":
      // Staff-only reads; ownership is enforced at the parent resource level.
      return { allowed: true };
    default:
      // Unreachable for staff kinds; personal kinds were handled above.
      return { allowed: false, reason: "not the file owner" };
  }
}

// Suspension guard — mirrors the rules enforced in staffOtp.ts + staffAccess.ts.
function canSuspendEmployee(actor, target, activeSuperAdminIds) {
  if (!actor || actor.role !== "super_admin") return false;
  if (actor.id === target.userId) return false; // cannot suspend self
  if (target.suspendedAt) return false; // already suspended
  if (target.role === "super_admin" && activeSuperAdminIds.length <= 1) return false; // last super admin
  return true;
}

export function run() {
  const results = [];
  const test = (name, fn) => {
    try {
      fn();
      results.push({ name, ok: true });
    } catch (e) {
      results.push({ name, ok: false, error: String(e.message || e).slice(0, 240) });
    }
  };
  const expect = (cond, msg) => {
    if (!cond) throw new Error(msg);
  };
  const expectDeny = (res, msg) => {
    if (res.allowed) throw new Error(`${msg} — expected DENY, got ALLOW`);
  };
  const expectAllow = (res, msg) => {
    if (!res.allowed) throw new Error(`${msg} — expected ALLOW, got DENY (${res.reason})`);
  };

  const uid = () => randomUUID();
  const salesA = { id: uid(), role: "employee" };
  const salesB = { id: uid(), role: "employee" };
  const techC = { id: uid(), role: "employee" };
  const noFilesEmployee = { id: uid(), role: "employee", permissionOverrides: { "files.read": false } };
  const admin = { id: uid(), role: "admin" };
  const superAdmin = { id: uid(), role: "super_admin" };
  const customerA = { id: uid(), role: "customer" };
  const customerB = { id: uid(), role: "customer" };
  const suspendedSales = { id: uid(), role: "employee", employee: { suspendedAt: 1760000000000 } };

  const instA = { id: uid(), assignedTo: salesA.id };
  const instB = { id: uid(), assignedTo: salesB.id };
  const repA = { id: uid(), technicianId: techC.id };
  const repB = { id: uid(), technicianId: salesB.id };

  const ctx = {
    installments: { [instA.id]: instA, [instB.id]: instB },
    repairs: { [repA.id]: repA, [repB.id]: repB },
  };

  const file = (relatedKind, relatedId, uploadedBy) => ({ relatedKind, relatedId, uploadedBy });

  // --- RBAC permission checks ---
  test("RBAC: super_admin can do anything", () => {
    expect(hasPermission(superAdmin, "employees.suspend"), "super_admin should pass");
    expect(hasPermission(superAdmin, "settings.manage"), "super_admin should pass");
  });
  test("RBAC: admin cannot manage employees / audit / settings", () => {
    for (const p of ["employees.create", "employees.suspend", "audit.read", "settings.manage"])
      expect(!hasPermission(admin, p), `admin should NOT have ${p}`);
    expect(hasPermission(admin, "orders.update"), "admin should have orders.update");
  });
  test("RBAC: employee cannot create/delete employees or manage settings", () => {
    for (const p of ["employees.create", "employees.delete", "settings.manage"])
      expect(!hasPermission(salesA, p), `employee should NOT have ${p}`);
    expect(hasPermission(salesA, "orders.update"), "employee should have orders.update");
  });
  test("RBAC: per-employee override can deny a role permission", () => {
    expect(!hasPermission(noFilesEmployee, "files.read"), "override must deny files.read");
  });
  test("RBAC: customer has no dashboard permission", () => {
    for (const p of ["orders.read", "files.read", "customers.read"])
      expect(!hasPermission(customerA, p), `customer should NOT have ${p}`);
  });
  test("RBAC: unauthenticated user has nothing", () => {
    expect(!hasPermission(null, "orders.read"), "null user must be denied");
  });

  // --- file access (permission + role + ownership) ---
  test("FILE: employee A → installment assigned to A = ALLOW", () =>
    expectAllow(canAccessFile(salesA, file("installment", instA.id), ctx), "assigned employee"));
  test("FILE: employee A → installment assigned to B = DENY", () =>
    expectDeny(canAccessFile(salesA, file("installment", instB.id), ctx), "cross-assignment read"));
  test("FILE: technician C → repair of technician C = ALLOW", () =>
    expectAllow(canAccessFile(techC, file("repair", repA.id), ctx), "assigned technician"));
  test("FILE: technician C → repair of technician B = DENY", () =>
    expectDeny(canAccessFile(techC, file("repair", repB.id), ctx), "cross-technician read"));
  test("FILE: admin reads any installment/repair file = ALLOW", () => {
    expectAllow(canAccessFile(admin, file("installment", instB.id), ctx), "admin installment");
    expectAllow(canAccessFile(admin, file("repair", repB.id), ctx), "admin repair");
  });
  test("FILE: super_admin reads any file = ALLOW", () =>
    expectAllow(canAccessFile(superAdmin, file("installment", instB.id), ctx), "super_admin"));
  test("FILE: customer → installment file = DENY even knowing the fileId", () =>
    expectDeny(canAccessFile(customerA, file("installment", instA.id), ctx), "customer→staff file"));
  test("FILE: customer → own uploaded file = ALLOW", () =>
    expectAllow(canAccessFile(customerA, file("other", null, customerA.id), ctx), "own upload"));
  test("FILE: customer → another user's file = DENY", () =>
    expectDeny(canAccessFile(customerA, file("other", null, customerB.id), ctx), "foreign upload"));
  test("FILE: employee without files.read = DENY", () =>
    expectDeny(canAccessFile(noFilesEmployee, file("product", uid()), ctx), "missing permission"));
  test("FILE: suspended employee = DENY even with a valid old session", () =>
    expectDeny(canAccessFile(suspendedSales, file("installment", instA.id), ctx), "suspended"));
  test("FILE: orphan file (resource missing) = DENY", () =>
    expectDeny(canAccessFile(salesA, file("installment", uid()), ctx), "missing resource"));

  // --- suspension guard ---
  const activeSuperAdminIds = [superAdmin.id];
  test("SUSPEND: super_admin can suspend an employee", () =>
    expect(canSuspendEmployee(superAdmin, { userId: salesA.id, role: "employee" }, activeSuperAdminIds), "should allow"));
  test("SUSPEND: cannot suspend self", () =>
    expect(!canSuspendEmployee(superAdmin, { userId: superAdmin.id, role: "super_admin" }, activeSuperAdminIds), "self"));
  test("SUSPEND: cannot suspend the LAST active super_admin", () =>
    expect(!canSuspendEmployee(superAdmin, { userId: uid(), role: "super_admin" }, activeSuperAdminIds), "last super admin"));
  test("SUSPEND: can suspend a super_admin when another is active", () =>
    expect(canSuspendEmployee(superAdmin, { userId: uid(), role: "super_admin" }, [superAdmin.id, uid()]), "2 super admins"));
  test("SUSPEND: cannot suspend an already-suspended employee", () =>
    expect(!canSuspendEmployee(superAdmin, { userId: salesA.id, role: "employee", suspendedAt: 1 }, activeSuperAdminIds), "already suspended"));
  test("SUSPEND: customer / employee cannot suspend anyone", () => {
    expect(!canSuspendEmployee(customerA, { userId: salesA.id, role: "employee" }, activeSuperAdminIds), "customer actor");
    expect(!canSuspendEmployee(admin, { userId: salesA.id, role: "employee" }, activeSuperAdminIds), "admin actor");
  });

  return { name: "run-policy-tests (authorization policies)", results, notes: [] };
}
