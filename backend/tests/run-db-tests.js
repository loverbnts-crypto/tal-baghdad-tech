// DB constraint + RBAC seed tests against the Phase 2 migrations,
// executed on an in-memory PostgreSQL (pg-mem).
import { createMemDb, setUpFromMigrations, readMigration } from "./apply-migrations.js";
import { randomUUID } from "node:crypto";

export function run() {
  const db = createMemDb();
  const notes = [];
  setUpFromMigrations(db, notes);

  const results = [];
  const test = (name, fn) => {
    try {
      fn();
      results.push({ name, ok: true });
    } catch (e) {
      results.push({ name, ok: false, error: String(e.message || e).slice(0, 240) });
    }
  };
  const expectError = (label, fn) => {
    try {
      fn();
    } catch {
      return;
    }
    throw new Error(`expected error (${label}) but the statement succeeded`);
  };

  const n = (sql) => db.public.none(sql);
  const q = (sql) => db.public.one(sql);
  const U = () => randomUUID();
  const ins = (table, cols, vals) => n(`INSERT INTO ${table} (id, ${cols}) VALUES ('${U()}', ${vals})`);
  const insNoId = (table, cols, vals) => n(`INSERT INTO ${table} (${cols}) VALUES (${vals})`);

  // ------------------------------------------------------------------ fixtures
  const userId = U();
  const staffUserId = U();
  const superAdminId = U();
  const productId = U();
  const product2 = U();
  const product3 = U();
  const couponId = U();
  const orderId = U();
  const warrantyId = U();
  const installmentId = U();
  const fileId = U();
  const file2 = U();
  const file3 = U();

  n(`INSERT INTO users (id, email, is_anonymous, password_hash) VALUES ('${userId}', 'cust@example.com', false, 'h')`);
  n(`INSERT INTO users (id, email, is_anonymous) VALUES ('${staffUserId}', 'staff@example.com', false)`);
  n(`INSERT INTO users (id, email, is_anonymous) VALUES ('${superAdminId}', 'sa@example.com', false)`);
  n(`INSERT INTO users (id, email, is_anonymous) VALUES ('${U()}', 'anon1@example.com', false)`); // non-staff user for cascade tests

  n(`INSERT INTO employees (id, user_id, phone) VALUES ('${U()}', '${staffUserId}', '07700000001')`);
  n(`INSERT INTO employees (id, user_id, phone) VALUES ('${U()}', '${superAdminId}', '07700000002')`);

  n(`INSERT INTO products (id, name_ar, price, stock_quantity) VALUES ('${productId}', 'هاتف X', 1000000, 5)`);
  n(`INSERT INTO products (id, name_ar, price, stock_quantity) VALUES ('${product2}', 'لابتوب', 2000000, 3)`);
  n(`INSERT INTO products (id, name_ar, price, stock_quantity) VALUES ('${product3}', 'سماعة', 50000, 10)`);

  n(`INSERT INTO coupons (id, code, type, discount_value) VALUES ('${couponId}', 'TEST10', 'percentage', 10)`);

  n(`INSERT INTO orders (id, order_number, customer_name, customer_phone, governorate, city, address, subtotal, shipping_fee, total, estimated_delivery) VALUES ('${orderId}', 'TB-1001', 'زيد', '07700000000', 'كربلاء', 'كربلاء', 'الشارع', 1000000, 0, 1000000, 'يومان')`);
  n(`INSERT INTO order_items (id, order_id, product_id, name_ar, price, quantity) VALUES ('${U()}', '${orderId}', '${productId}', 'هاتف X', 1000000, 1)`);
  n(`INSERT INTO customers (id, customer_number, phone, name) VALUES ('${U()}', 1001, '07700000000', 'زيد')`);
  n(`INSERT INTO file_metadata (id, storage_key, mime_type, size_bytes) VALUES ('${fileId}', 'k1', 'image/png', 100)`);
  n(`INSERT INTO file_metadata (id, storage_key, mime_type, size_bytes) VALUES ('${file2}', 'k2', 'image/png', 200)`);
  n(`INSERT INTO file_metadata (id, storage_key, mime_type, size_bytes) VALUES ('${file3}', 'k3', 'application/pdf', 300)`);
  n(`INSERT INTO product_images (id, product_id, file_id, position) VALUES ('${U()}', '${productId}', '${fileId}', 0)`);
  n(`INSERT INTO product_images (id, product_id, file_id, position) VALUES ('${U()}', '${product3}', '${file2}', 0)`);
  n(`INSERT INTO installment_requests (id, request_number, customer_name, customer_phone, province, city, customer_address, national_id, job, monthly_salary, employer, product_id, product_name, product_price, down_payment, months, monthly_payment) VALUES ('${installmentId}', 'TB-INS-1001', 'زيد', '07700000000', 'كربلاء', 'كربلاء', 'شارع', '1234567890', 'موظف', 1000000, 'شركة', '${product2}', 'لابتوب', 2000000, 500000, 12, 150000)`);
  n(`INSERT INTO warranties (id, warranty_number, order_id, order_number, invoice_number, product_id, product_name, customer_name, customer_phone, purchase_date, warranty_start_date, warranty_end_date, warranty_months) VALUES ('${warrantyId}', 'TB-WRN-1001', '${orderId}', 'TB-1001', 'TB-1001', '${productId}', 'هاتف X', 'زيد', '07700000000', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', '2027-01-01T00:00:00Z', 12)`);
  n(`INSERT INTO wishlist_items (id, user_id, product_id) VALUES ('${U()}', '${userId}', '${productId}')`);
  n(`INSERT INTO upload_tickets (id, token_hash, kind, created_at, expires_at) VALUES ('${U()}', 'tok-1', 'installment', '2026-01-01T00:00:00Z', '2026-01-01T00:15:00Z')`);

  // ------------------------------------------------------------------ A) schema applied
  const TABLES = [
    "users", "sessions", "password_reset_tokens", "mfa_totp", "otp_codes",
    "login_attempts", "rate_limit_buckets", "roles", "permissions",
    "role_permissions", "employees", "employee_permissions", "employee_sections",
    "customers", "products", "file_metadata", "product_images", "coupons",
    "orders", "order_items", "coupon_usages", "installment_requests",
    "repair_requests", "warranties", "warranty_claims", "inquiries",
    "wishlist_items", "cms_content", "cms_banners", "cms_policies",
    "store_sections", "store_settings", "app_settings", "upload_tickets",
    "audit_logs", "schema_migrations",
  ];
  test(`A1: all ${TABLES.length} tables exist`, () => {
    for (const t of TABLES) n(`SELECT * FROM ${t} LIMIT 0`);
  });
  test("A2: enums exist (order_status, user_role, file_kind, ...)", () => {
    n(`INSERT INTO orders (id, order_number, customer_name, customer_phone, governorate, city, address, subtotal, shipping_fee, total, estimated_delivery, status) VALUES ('${U()}', 'TB-1002', 'علي', '07711111111', 'كربلاء', 'كربلاء', 'شارع', 500000, 0, 500000, 'يوم', 'shipped')`);
    n(`INSERT INTO file_metadata (id, storage_key, mime_type, size_bytes, kind) VALUES ('${U()}', 'k4', 'image/png', 10, 'product')`);
  });

  // ------------------------------------------------------------------ B) FK insertion violations
  test("B1: coupon_usages.order_id — FK to nonexistent order rejected", () =>
    expectError("FK coupon_usages.order_id", () =>
      insNoId("coupon_usages", "coupon_id, code, customer_phone, order_id, discount, order_total", `'${couponId}', 'TEST10', '07700000000', '${U()}', 1000, 10000`)));
  test("B2: orders.coupon_id — FK to nonexistent coupon rejected", () =>
    expectError("FK orders.coupon_id", () =>
      n(`INSERT INTO orders (id, order_number, customer_name, customer_phone, governorate, city, address, subtotal, shipping_fee, total, estimated_delivery, coupon_id) VALUES ('${U()}', 'TB-1003', 'علي', '07711111111', 'كربلاء', 'كربلاء', 'شارع', 1000, 0, 1000, 'يوم', '${U()}')`)));
  test("B3: product_images.file_id — FK to nonexistent file rejected", () =>
    expectError("FK product_images.file_id", () =>
      ins("product_images", "product_id, file_id, position", `'${productId}', '${U()}', 1`)));
  test("B4: warranty_claims.warranty_id — FK to nonexistent warranty rejected", () =>
    expectError("FK warranty_claims.warranty_id", () =>
      ins("warranty_claims", "claim_number, warranty_id, warranty_number, issue", `'TB-CLM-1', '${U()}', 'TB-WRN-0', 'شاشة'`)));
  test("B5: order_items.order_id — FK to nonexistent order rejected", () =>
    expectError("FK order_items.order_id", () =>
      ins("order_items", "order_id, product_id, name_ar, price, quantity", `'${U()}', '${productId}', 'x', 1000, 1`)));

  // ------------------------------------------------------------------ C) FK actions
  test("C1: RESTRICT — cannot delete product referenced by order_items", () =>
    expectError("RESTRICT products", () => n(`DELETE FROM products WHERE id = '${productId}'`)));
  test("C2: CASCADE — deleting a user removes their wishlist rows", () => {
    n(`INSERT INTO wishlist_items (id, user_id, product_id) VALUES ('${U()}', '${staffUserId}', '${productId}')`);
    n(`DELETE FROM users WHERE id = '${staffUserId}'`);
    const r = q(`SELECT count(*) AS c FROM wishlist_items WHERE user_id = '${staffUserId}'`);
    if (Number(r.c) !== 0) throw new Error(`wishlist rows remain: ${r.c}`);
  });
  test("C3: SET NULL — deleting a product nulls installment_requests.product_id", () => {
    n(`DELETE FROM products WHERE id = '${product2}'`);
    const r = q(`SELECT product_id FROM installment_requests WHERE id = '${installmentId}'`);
    if (r.product_id !== null) throw new Error(`expected NULL product_id, got ${r.product_id}`);
  });
  test("C4: CASCADE — deleting a product removes its gallery rows", () => {
    n(`DELETE FROM products WHERE id = '${product3}'`);
    const r = q(`SELECT count(*) AS c FROM product_images WHERE product_id = '${product3}'`);
    if (Number(r.c) !== 0) throw new Error(`product_images remain: ${r.c}`);
  });

  // ------------------------------------------------------------------ D) UNIQUE
  test("D1: duplicate customers.phone rejected", () =>
    expectError("UNIQUE customers.phone", () =>
      insNoId("customers", "customer_number, phone, name", "1002, '07700000000', 'نسخة'")));
  test("D2: duplicate orders.order_number rejected", () =>
    expectError("UNIQUE orders.order_number", () =>
      n(`INSERT INTO orders (id, order_number, customer_name, customer_phone, governorate, city, address, subtotal, shipping_fee, total, estimated_delivery) VALUES ('${U()}', 'TB-1001', 'علي', '07711111111', 'كربلاء', 'كربلاء', 'شارع', 1000, 0, 1000, 'يوم')`)));
  test("D3: duplicate users.email rejected", () =>
    expectError("UNIQUE users.email", () =>
      n(`INSERT INTO users (id, email, is_anonymous) VALUES ('${U()}', 'cust@example.com', false)`)));
  test("D4: duplicate upload_tickets.token_hash rejected", () =>
    expectError("UNIQUE upload_tickets.token_hash", () =>
      ins("upload_tickets", "token_hash, kind, created_at, expires_at", `'tok-1', 'repair', '2026-01-01T00:00:00Z', '2026-01-01T00:15:00Z'`)));
  test("D5: multiple anonymous users with NULL email allowed", () => {
    n(`INSERT INTO users (id, email, is_anonymous) VALUES ('${U()}', NULL, true)`);
    n(`INSERT INTO users (id, email, is_anonymous) VALUES ('${U()}', NULL, true)`);
  });

  // ------------------------------------------------------------------ E) CHECK
  test("E1: negative product price rejected", () =>
    expectError("CHECK products.price", () =>
      ins("products", "name_ar, price, stock_quantity", "'سلعة', -1, 1")));
  test("E2: order total invariant (total ≠ subtotal − coupon + shipping) rejected", () =>
    expectError("CHECK orders.total", () =>
      n(`INSERT INTO orders (id, order_number, customer_name, customer_phone, governorate, city, address, subtotal, shipping_fee, total, estimated_delivery) VALUES ('${U()}', 'TB-1004', 'علي', '07711111111', 'كربلاء', 'كربلاء', 'شارع', 1000000, 0, 999999, 'يوم')`)));
  test("E3: installment months not in (6,12,18,24) rejected", () =>
    expectError("CHECK installment months", () =>
      ins("installment_requests", "request_number, customer_name, customer_phone, province, city, customer_address, national_id, job, monthly_salary, employer, product_name, product_price, down_payment, months, monthly_payment", "'TB-INS-2', 'علي', '07711111111', 'كربلاء', 'كربلاء', 'شارع', '1', 'موظف', 1000, 'شركة', 'لابتوب', 1000, 100, 5, 100")));
  test("E4: percentage coupon > 100 rejected", () =>
    expectError("CHECK coupons percentage", () =>
      ins("coupons", "code, type, discount_value", "'BAD150', 'percentage', 150")));
  test("E5: completed_orders > order_count rejected", () =>
    expectError("CHECK customers counters", () =>
      ins("customers", "customer_number, phone, name, order_count, completed_orders", "1003, '07722222222', 'علي', 1, 2")));
  test("E6: employees.suspended_at without suspended_by rejected", () =>
    expectError("CHECK employees suspension", () =>
      n(`INSERT INTO employees (id, user_id, phone, suspended_at) VALUES ('${U()}', '${U()}', '07733333333', '2026-01-01T00:00:00Z')`)));
  test("E7: real account without email rejected", () =>
    expectError("CHECK users email", () =>
      n(`INSERT INTO users (id, email, is_anonymous) VALUES ('${U()}', NULL, false)`)));
  test("E8: upload_ticket expiring before creation rejected", () =>
    expectError("CHECK upload_tickets expiry", () =>
      ins("upload_tickets", "token_hash, kind, created_at, expires_at", `'tok-2', 'repair', '2026-01-01T00:15:00Z', '2026-01-01T00:00:00Z'`)));
  test("E9: warranty ending before it starts rejected", () =>
    expectError("CHECK warranties dates", () =>
      n(`INSERT INTO warranties (id, warranty_number, order_id, order_number, invoice_number, product_id, product_name, customer_name, customer_phone, purchase_date, warranty_start_date, warranty_end_date, warranty_months) VALUES ('${U()}', 'TB-WRN-2', '${orderId}', 'TB-1001', 'TB-1001', '${productId}', 'x', 'علي', '07711111111', '2026-01-01T00:00:00Z', '2027-01-01T00:00:00Z', '2026-06-01T00:00:00Z', 12)`)));
  test("E10: zero-quantity order item rejected", () =>
    expectError("CHECK order_items.quantity", () =>
      ins("order_items", "order_id, product_id, name_ar, price, quantity", `'${orderId}', '${productId}', 'x', 1000, 0`)));
  test("E11: inquiry marked read without read_at rejected", () =>
    expectError("CHECK inquiries read", () =>
      ins("inquiries", "name, phone, subject, message, status", "'علي', '07711111111', 'سؤال', 'نص', 'read'")));
  test("E12: coupon_code without coupon_id rejected", () =>
    expectError("CHECK orders coupon", () =>
      n(`INSERT INTO orders (id, order_number, customer_name, customer_phone, governorate, city, address, subtotal, shipping_fee, total, estimated_delivery, coupon_code) VALUES ('${U()}', 'TB-1005', 'علي', '07711111111', 'كربلاء', 'كربلاء', 'شارع', 1000, 0, 1000, 'يوم', 'TEST10')`)));

  // ------------------------------------------------------------------ F) ENUM
  test("F1: invalid order_status rejected", () =>
    expectError("ENUM order_status", () =>
      n(`INSERT INTO orders (id, order_number, customer_name, customer_phone, governorate, city, address, subtotal, shipping_fee, total, estimated_delivery, status) VALUES ('${U()}', 'TB-1006', 'علي', '07711111111', 'كربلاء', 'كربلاء', 'شارع', 1000, 0, 1000, 'يوم', 'bogus')`)));
  test("F2: invalid payment_method rejected", () =>
    expectError("ENUM payment_method", () =>
      n(`INSERT INTO orders (id, order_number, customer_name, customer_phone, governorate, city, address, subtotal, shipping_fee, total, estimated_delivery, payment_method) VALUES ('${U()}', 'TB-1007', 'علي', '07711111111', 'كربلاء', 'كربلاء', 'شارع', 1000, 0, 1000, 'يوم', 'crypto')`)));

  // ------------------------------------------------------------------ G) identity
  test("G1: BIGSERIAL identity increments on schema_migrations", () => {
    n(`INSERT INTO schema_migrations (name) VALUES ('t1')`);
    n(`INSERT INTO schema_migrations (name) VALUES ('t2')`);
    const r = q(`SELECT min(id) AS lo, max(id) AS hi FROM schema_migrations`);
    if (Number(r.hi) <= Number(r.lo)) throw new Error(`identity not increasing: ${JSON.stringify(r)}`);
  });

  // ------------------------------------------------------------------ H) transactions
  // pg-mem only honors BEGIN/COMMIT/ROLLBACK when they share a single call
  // with their statements (separate calls auto-commit each time). The
  // combined-form tests below still exercise REAL rollback semantics: a
  // rolled-back insert must be gone, a committed insert must persist.
  test("H1: ROLLBACK discards the insert", () => {
    n(`BEGIN; INSERT INTO users (id, email, is_anonymous) VALUES ('${U()}', 'tx1@example.com', false); ROLLBACK;`);
    const r = q(`SELECT count(*) AS c FROM users WHERE email = 'tx1@example.com'`);
    if (Number(r.c) !== 0) throw new Error("rollback leaked a row");
  });
  test("H2: COMMIT persists the insert", () => {
    n(`BEGIN; INSERT INTO users (id, email, is_anonymous) VALUES ('${U()}', 'tx2@example.com', false); COMMIT;`);
    const r = q(`SELECT count(*) AS c FROM users WHERE email = 'tx2@example.com'`);
    if (Number(r.c) !== 1) throw new Error("commit lost a row");
  });

  // ------------------------------------------------------------------ I) RBAC seed
  test("I1: exactly 4 system roles seeded", () => {
    const r = q("SELECT count(*) AS c FROM roles");
    if (Number(r.c) !== 4) throw new Error(`expected 4 roles, got ${r.c}`);
  });
  test("I2: permissions catalog seeded (>= 30)", () => {
    const r = q("SELECT count(*) AS c FROM permissions");
    if (Number(r.c) < 30) throw new Error(`too few permissions: ${r.c}`);
  });
  test("I3: super_admin granted every permission", () => {
    const perms = Number(q("SELECT count(*) AS c FROM permissions").c);
    const granted = Number(q(
      "SELECT count(*) AS c FROM role_permissions rp JOIN roles r ON r.id = rp.role_id WHERE r.key = 'super_admin'",
    ).c);
    if (granted !== perms) throw new Error(`super_admin has ${granted}/${perms}`);
  });
  test("I4: admin excluded from employees.* / audit.read / settings.manage", () => {
    const r = q(
      `SELECT count(*) AS c FROM role_permissions rp
       JOIN roles r ON r.id = rp.role_id
       JOIN permissions p ON p.id = rp.permission_id
       WHERE r.key = 'admin' AND (p.key LIKE 'employees.%' OR p.key IN ('audit.read', 'settings.manage'))`,
    );
    if (Number(r.c) !== 0) throw new Error(`admin leaked ${r.c} privileged permissions`);
  });
  test("I5: employee role has exactly the 19 operational permissions", () => {
    const r = q(
      "SELECT count(*) AS c FROM role_permissions rp JOIN roles r ON r.id = rp.role_id WHERE r.key = 'employee'",
    );
    if (Number(r.c) !== 19) throw new Error(`employee has ${r.c} permissions, expected 19`);
  });
  test("I6: customer role has zero dashboard permissions", () => {
    const r = q(
      "SELECT count(*) AS c FROM role_permissions rp JOIN roles r ON r.id = rp.role_id WHERE r.key = 'customer'",
    );
    if (Number(r.c) !== 0) throw new Error(`customer has ${r.c} permissions`);
  });
  test("I7: no orphan role_permissions rows", () => {
    const r = q(
      `SELECT count(*) AS c FROM role_permissions rp
       LEFT JOIN roles r ON r.id = rp.role_id
       LEFT JOIN permissions p ON p.id = rp.permission_id
       WHERE r.id IS NULL OR p.id IS NULL`,
    );
    if (Number(r.c) !== 0) throw new Error(`orphans: ${r.c}`);
  });

  // ------------------------------------------------------------------ J) source-level (not emulatable in pg-mem)
  const m3 = readMigration("0003_audit_and_triggers.sql");
  const m4 = readMigration("0004_grants.sql");
  const m5 = readMigration("0005_search_and_counters.sql");
  const m1 = readMigration("0001_init_schema.sql");
  test("J1: audit_logs append-only guards exist in 0003 (row + truncate triggers)", () => {
    for (const needle of [
      "BEFORE UPDATE OR DELETE ON audit_logs",
      "BEFORE TRUNCATE ON audit_logs",
      "RAISE EXCEPTION 'audit_logs is append-only",
    ]) {
      if (!m3.includes(needle)) throw new Error(`missing in 0003: ${needle}`);
    }
  });
  test("J2: updated_at maintenance trigger defined in 0003", () => {
    if (!m3.includes("set_updated_at")) throw new Error("set_updated_at missing");
  });
  test("J3: 0004 revokes UPDATE/DELETE/TRUNCATE on audit_logs from app_runtime", () => {
    for (const needle of [
      "REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM app_runtime",
      "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES",
      "ALTER DEFAULT PRIVILEGES",
    ]) {
      if (!m4.includes(needle)) throw new Error(`missing in 0004: ${needle}`);
    }
  });
  test("J4: 0005 ships pg_trgm search indexes for every lookup pattern", () => {
    for (const needle of [
      "idx_products_name_ar_trgm", "idx_orders_number_trgm", "idx_orders_phone_trgm",
      "idx_customers_phone_trgm", "idx_warranties_number_trgm", "idx_warranties_phone_trgm",
      "idx_repairs_phone_trgm", "idx_installments_phone_trgm", "idx_inquiries_phone_trgm",
      "next_sequence_number",
    ]) {
      if (!m5.includes(needle)) throw new Error(`missing in 0005: ${needle}`);
    }
  });
  test("J5: 0001 creates coupons before orders (FK target ordering)", () => {
    if (m1.indexOf("CREATE TABLE coupons") > m1.indexOf("CREATE TABLE orders"))
      throw new Error("coupons created after orders — FK would fail");
    if (m1.indexOf("CREATE TABLE coupon_usages") < m1.indexOf("CREATE TABLE orders"))
      throw new Error("coupon_usages created before orders");
  });
  test("J6: no permanent public URL column in file_metadata", () => {
    if (/public_?url/i.test(m1.replace(/\s+/g, " "))) throw new Error("public URL column found in file design");
  });

  return {
    name: "run-db-tests (in-memory pg-mem)",
    results,
    notes,
    tableCount: TABLES.length,
  };
}
