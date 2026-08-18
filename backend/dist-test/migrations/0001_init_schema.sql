-- ============================================================================
-- 0001_init_schema.sql
-- Enterprise PostgreSQL schema for تل بغداد للتقنيات الحديثة
-- Phase 2 (design only — no data migration). Mirrors the current Convex
-- schema (src/convex/schema.ts) 1:1, with proper relational design.
--
-- Conventions:
--   * snake_case columns (SQL standard). A field-level mapping table
--     Convex field -> SQL column lives in backend/README.md so the future
--     compatibility layer can translate without touching the frontend.
--   * Money = bigint (Iraqi Dinar has no subunit; avoids float drift).
--   * Timestamps = timestamptz (the API layer converts to/from epoch ms).
--   * Arrays that Convex stored as embedded arrays are jsonb columns
--     (specs, features, status_history, cost_breakdown, parts_used, ...).
--   * Soft delete via deleted_at on business entities.
--   * File objects live in Private Object Storage; PostgreSQL only stores
--     opaque storage keys + metadata (no permanent public URLs anywhere).
--   * Table creation order matters: FK targets must already exist
--     (coupons before orders, coupon_usages after both).
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto; -- gen_random_uuid()

-- ---------------------------------------------------------------------------
-- Enums (mirror src/convex/schema.ts validators)
-- ---------------------------------------------------------------------------
CREATE TYPE user_role AS ENUM ('customer', 'employee', 'admin', 'super_admin');

CREATE TYPE order_status AS ENUM
  ('new', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled');

CREATE TYPE payment_method AS ENUM ('cod', 'bank_transfer', 'zain_cash');

CREATE TYPE delivery_method AS ENUM ('karbala', 'other');

CREATE TYPE customer_tier AS ENUM ('new', 'returning', 'vip');

CREATE TYPE inquiry_status AS ENUM ('new', 'read', 'archived');

CREATE TYPE installment_status AS ENUM
  ('pending', 'approved', 'rejected', 'completed', 'needs_docs');

CREATE TYPE repair_status AS ENUM
  ('received', 'waiting_inspection', 'inspection_complete', 'waiting_approval',
   'waiting_parts', 'under_repair', 'quality_check', 'ready_pickup',
   'delivered', 'cancelled');

CREATE TYPE warranty_status AS ENUM ('active', 'expiring_soon', 'expired', 'void');

CREATE TYPE warranty_claim_status AS ENUM
  ('pending', 'approved', 'rejected', 'repaired', 'replaced', 'closed');

CREATE TYPE coupon_type AS ENUM ('percentage', 'fixed', 'free_shipping');

CREATE TYPE coupon_applies_to AS ENUM ('all', 'categories', 'products');

CREATE TYPE coupon_customer_limit AS ENUM ('everyone', 'first_order', 'returning', 'vip');

-- File taxonomy for file_metadata
CREATE TYPE file_kind AS ENUM
  ('product', 'banner', 'installment', 'repair', 'warranty', 'avatar', 'other');

CREATE TYPE file_status AS ENUM ('active', 'deleted');

CREATE TYPE upload_ticket_kind AS ENUM
  ('installment', 'repair', 'product', 'banner', 'other');

CREATE TYPE audit_result AS ENUM ('success', 'denied', 'error');

-- ===========================================================================
-- 1) IDENTITY & AUTHENTICATION
-- ===========================================================================

-- Account records only (login identity). Employee/business data lives in
-- `employees` — accounts and employee records are separated by design.
CREATE TABLE users (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email              text UNIQUE,                 -- normalized lowercase
  email_verified_at  timestamptz,
  password_hash      text,                        -- Argon2id; NULL for anonymous
  is_anonymous       boolean NOT NULL DEFAULT false,
  name               text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz,
  -- An anonymous account may have no email; a real account must provide one.
  CHECK (email IS NOT NULL OR is_anonymous)
);

-- Server-side sessions. Only the SHA-256 hash of the token is stored; the
-- raw token is handed to the client inside an httpOnly cookie only.
CREATE TABLE sessions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash    text NOT NULL UNIQUE,             -- SHA-256 hex of the token
  ip            inet,
  user_agent    text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz,
  expires_at    timestamptz NOT NULL,
  revoked_at    timestamptz,                      -- explicit revocation (logout/kill)
  rotated_from  uuid REFERENCES sessions(id) ON DELETE SET NULL, -- rotation chain
  CHECK (expires_at > created_at)
);

CREATE INDEX idx_sessions_user   ON sessions(user_id);
CREATE INDEX idx_sessions_live   ON sessions(user_id) WHERE revoked_at IS NULL AND expires_at > now();

-- Password reset tokens (customer "forgot password" — currently absent in the
-- app; the schema is ready for it). Hashed, expiring, single-use.
CREATE TABLE password_reset_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > created_at),
  CHECK (used_at IS NULL OR used_at <= expires_at)
);

CREATE INDEX idx_password_reset_user ON password_reset_tokens(user_id);

-- TOTP MFA for staff/admins. The shared secret is stored ENCRYPTED (app-level
-- AEAD with APP_ENC_KEY — never in plaintext and never client-side).
CREATE TABLE mfa_totp (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  secret_encrypted    bytea NOT NULL,             -- AEAD-encrypted TOTP secret
  secret_iv           bytea NOT NULL,             -- per-row nonce/IV
  secret_salt         bytea NOT NULL,             -- per-row KDF salt
  verified_at         timestamptz,                -- first successful challenge
  enabled_at          timestamptz,
  revoked_at          timestamptz,
  last_used_at        timestamptz,
  recovery_codes_hash jsonb NOT NULL DEFAULT '[]'::jsonb, -- array of SHA-256 hashes
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (revoked_at IS NULL OR (revoked_at IS NOT NULL AND enabled_at IS NOT NULL))
);

CREATE INDEX idx_mfa_user ON mfa_totp(user_id);

-- Staff login OTP codes (mirrors staffOtpCodes / staffOtp.ts). Hashed,
-- expiring, single-use, attempt-limited, resend-throttled server-side.
CREATE TABLE otp_codes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email       text NOT NULL,                      -- normalized staff email
  code_hash   text NOT NULL,                      -- SHA-256 of the 6-digit code
  purpose     text NOT NULL DEFAULT 'staff_login',
  expires_at  timestamptz NOT NULL,
  attempts    integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  consumed_at timestamptz,
  ip          inet,
  user_agent  text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > created_at),
  CHECK (consumed_at IS NULL OR consumed_at <= expires_at)
);

CREATE INDEX idx_otp_email_created ON otp_codes(email, created_at DESC);
CREATE INDEX idx_otp_user_created  ON otp_codes(user_id, created_at DESC);

-- Brute-force / login attempt ledger (server-side rate limiting persistence).
CREATE TABLE login_attempts (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  key          text NOT NULL,                     -- e.g. email, phone, or ip
  kind         text NOT NULL DEFAULT 'password',  -- password | otp | totp
  ip           inet,
  succeeded    boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_login_attempts_key_time ON login_attempts(key, created_at DESC);
CREATE INDEX idx_login_attempts_ip_time  ON login_attempts(ip, created_at DESC);

-- Generic rate-limit buckets (mirrors src/convex/rateLimit.ts semantics:
-- server-side decision, client cannot supply limit/window).
CREATE TABLE rate_limit_buckets (
  key          text NOT NULL,                     -- "submit:repair:phone" etc.
  window_start timestamptz NOT NULL,
  count        integer NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (key, window_start)
);

CREATE INDEX idx_rate_limit_key ON rate_limit_buckets(key, window_start DESC);

-- ===========================================================================
-- 2) RBAC — ROLES, PERMISSIONS (app-level; separate from Postgres roles)
-- ===========================================================================

CREATE TABLE roles (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key         text NOT NULL UNIQUE,               -- customer | employee | admin | super_admin
  label       text NOT NULL,
  description text,
  is_system   boolean NOT NULL DEFAULT true,      -- system roles cannot be deleted
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE permissions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key         text NOT NULL UNIQUE,               -- e.g. orders.update
  module      text NOT NULL,                      -- orders | customers | files | ...
  label       text NOT NULL,
  description text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE role_permissions (
  role_id       uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  granted       boolean NOT NULL DEFAULT true,    -- future denials without deleting
  PRIMARY KEY (role_id, permission_id)
);

CREATE INDEX idx_role_permissions_perm ON role_permissions(permission_id);

-- ===========================================================================
-- 3) EMPLOYEES (separate from accounts) + per-employee grants/sections
-- ===========================================================================

CREATE TABLE employees (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  job_title     text,
  phone         text NOT NULL UNIQUE,             -- normalized 0XXXXXXXXX
  address       text,
  notes         text,                             -- private admin notes
  joined_at     timestamptz,
  last_login_at timestamptz,
  suspended_at  timestamptz,                      -- suspension flag — enforced server-side
  suspended_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,
  -- A suspension must always carry the actor who issued it.
  CHECK (suspended_at IS NULL OR suspended_by IS NOT NULL)
);

CREATE INDEX idx_employees_suspended ON employees(suspended_at) WHERE suspended_at IS NOT NULL AND deleted_at IS NULL;

-- Per-employee permission overrides (mirrors employees.updatePermission:
-- an employee role user can be granted/denied individual permissions).
CREATE TABLE employee_permissions (
  employee_id   uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  granted       boolean NOT NULL DEFAULT true,
  PRIMARY KEY (employee_id, permission_id)
);

-- Per-employee admin sections (mirrors effectiveSections: which dashboard
-- sections this employee may open).
CREATE TABLE employee_sections (
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  section     text NOT NULL,                      -- e.g. orders, products, customers...
  PRIMARY KEY (employee_id, section)
);

-- ===========================================================================
-- 4) CATALOG & CUSTOMERS
-- ===========================================================================

CREATE TABLE customers (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_number  bigint NOT NULL UNIQUE,        -- sequential C-1001...
  user_id          uuid UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  phone            text NOT NULL UNIQUE,          -- normalized 0XXXXXXXXX — dedupe key
  name             text NOT NULL,
  alt_phone        text,
  governorate      text,
  city             text,
  address          text,
  landmark         text,
  order_count      integer NOT NULL DEFAULT 0 CHECK (order_count >= 0),
  completed_orders integer NOT NULL DEFAULT 0 CHECK (completed_orders >= 0),
  total_spent      bigint NOT NULL DEFAULT 0 CHECK (total_spent >= 0),
  first_order_at   timestamptz,
  last_order_at    timestamptz,
  tier             customer_tier NOT NULL DEFAULT 'new',
  notes            text,                          -- private admin notes
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  CHECK (completed_orders <= order_count)
);

CREATE INDEX idx_customers_tier         ON customers(tier);
CREATE INDEX idx_customers_governorate  ON customers(governorate);
CREATE INDEX idx_customers_last_order   ON customers(last_order_at DESC);
CREATE INDEX idx_customers_total_spent  ON customers(total_spent DESC);
CREATE INDEX idx_customers_order_count  ON customers(order_count DESC);

CREATE TABLE products (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar             text NOT NULL,
  name_en             text,
  brand               text,
  category            text,
  condition           text,                       -- جديد / شبه جديد / مستعمل
  sku                 text UNIQUE,
  barcode             text,
  price               bigint NOT NULL CHECK (price >= 0),        -- IQD
  old_price           bigint CHECK (old_price IS NULL OR old_price >= price),
  stock_quantity      integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  low_stock_threshold integer CHECK (low_stock_threshold IS NULL OR low_stock_threshold >= 0),
  warranty            text,
  warranty_months     integer CHECK (warranty_months IS NULL OR warranty_months > 0),
  description         text,
  specs               jsonb NOT NULL DEFAULT '[]'::jsonb,        -- array of lines
  features            jsonb NOT NULL DEFAULT '[]'::jsonb,        -- array of lines
  featured            boolean NOT NULL DEFAULT false,
  is_available        boolean NOT NULL DEFAULT true,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz
);

CREATE INDEX idx_products_category ON products(category) WHERE deleted_at IS NULL;
CREATE INDEX idx_products_brand    ON products(brand) WHERE deleted_at IS NULL;
CREATE INDEX idx_products_featured ON products(featured) WHERE is_available AND deleted_at IS NULL;
CREATE INDEX idx_products_sku      ON products(sku) WHERE sku IS NOT NULL;

-- ===========================================================================
-- 5) FILES — metadata only. Objects live in Private Object Storage.
--    No permanent public URLs are ever stored; the API issues short-lived
--    signed URLs after a server-side authorization check.
-- ===========================================================================

CREATE TABLE file_metadata (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_key       text NOT NULL UNIQUE,         -- opaque object key (server-generated)
  original_filename text,                         -- sanitized, display-only
  mime_type         text NOT NULL,
  size_bytes        bigint NOT NULL CHECK (size_bytes >= 0),
  sha256            text,                         -- content hash (integrity)
  kind              file_kind NOT NULL DEFAULT 'other',
  uploaded_by       uuid REFERENCES users(id) ON DELETE SET NULL,
  related_kind      text,                         -- product | banner | installment | repair | warranty
  related_id        uuid,                         -- polymorphic owner reference
  status            file_status NOT NULL DEFAULT 'active',
  created_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz
);

CREATE INDEX idx_files_kind          ON file_metadata(kind) WHERE status = 'active';
CREATE INDEX idx_files_uploaded_by   ON file_metadata(uploaded_by);
CREATE INDEX idx_files_related       ON file_metadata(related_kind, related_id);

-- Product gallery (ordered images; first position = main image).
CREATE TABLE product_images (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  file_id    uuid NOT NULL UNIQUE REFERENCES file_metadata(id) ON DELETE CASCADE,
  position   integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, position)
);

-- ===========================================================================
-- 6) COUPONS
-- ===========================================================================
-- NOTE: coupons is defined BEFORE orders because orders.coupon_id has a
-- foreign key to coupons(id) — PostgreSQL requires the referenced table to
-- exist first. coupon_usages (which references orders) is defined after
-- orders in section 7.

CREATE TABLE coupons (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code                text NOT NULL UNIQUE,       -- uppercase, e.g. RAMADAN10
  type                coupon_type NOT NULL,
  description         text,
  discount_value      bigint NOT NULL CHECK (discount_value > 0),
  start_at            timestamptz,
  expires_at          timestamptz,
  max_uses            integer CHECK (max_uses IS NULL OR max_uses > 0),
  uses_per_customer   integer CHECK (uses_per_customer IS NULL OR uses_per_customer > 0),
  min_order_amount    bigint CHECK (min_order_amount IS NULL OR min_order_amount >= 0),
  max_discount        bigint CHECK (max_discount IS NULL OR max_discount >= 0),
  active              boolean NOT NULL DEFAULT true,
  applies_to          coupon_applies_to NOT NULL DEFAULT 'all',
  category_ids        jsonb NOT NULL DEFAULT '[]'::jsonb,   -- category names
  product_ids         jsonb NOT NULL DEFAULT '[]'::jsonb,   -- product uuids
  customer_limit      coupon_customer_limit NOT NULL DEFAULT 'everyone',
  usage_count         integer NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  total_discount_given bigint NOT NULL DEFAULT 0 CHECK (total_discount_given >= 0),
  revenue_generated   bigint NOT NULL DEFAULT 0 CHECK (revenue_generated >= 0),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz,
  -- A percentage coupon's value must be 1..100; a fixed coupon is IQD.
  CHECK (type <> 'percentage' OR discount_value BETWEEN 1 AND 100),
  CHECK (expires_at IS NULL OR start_at IS NULL OR expires_at > start_at)
);

CREATE INDEX idx_coupons_active ON coupons(active) WHERE deleted_at IS NULL AND (expires_at IS NULL OR expires_at > now());

-- ===========================================================================
-- 7) ORDERS
-- ===========================================================================

CREATE TABLE orders (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number      text NOT NULL UNIQUE,         -- sequential TB-1001...
  status            order_status NOT NULL DEFAULT 'new',
  status_history    jsonb NOT NULL DEFAULT '[]'::jsonb,  -- [{status, at, ...}]
  customer_id       uuid REFERENCES users(id) ON DELETE SET NULL,
  customer_name     text NOT NULL,
  customer_phone    text NOT NULL,                -- normalized 0XXXXXXXXX
  alt_phone         text,
  governorate       text NOT NULL,
  city              text NOT NULL,
  address           text NOT NULL,
  landmark          text,
  notes             text,
  subtotal          bigint NOT NULL CHECK (subtotal >= 0),
  discount          bigint NOT NULL DEFAULT 0 CHECK (discount >= 0),   -- old-price savings
  shipping_fee      bigint NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  total             bigint NOT NULL CHECK (total >= 0),
  payment_method    payment_method NOT NULL DEFAULT 'cod',
  delivery_method   delivery_method NOT NULL DEFAULT 'karbala',
  estimated_delivery text NOT NULL,
  coupon_id         uuid REFERENCES coupons(id) ON DELETE SET NULL,
  coupon_code       text,
  coupon_discount   bigint CHECK (coupon_discount IS NULL OR coupon_discount >= 0),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,
  -- Money invariant: total = subtotal - discount - coupon + shipping.
  CHECK (total = subtotal - discount - COALESCE(coupon_discount, 0) + shipping_fee),
  CHECK (coupon_id IS NOT NULL OR coupon_code IS NULL)
);

CREATE INDEX idx_orders_status        ON orders(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_orders_customer_phone ON orders(customer_phone);
CREATE INDEX idx_orders_customer_id   ON orders(customer_id);
CREATE INDEX idx_orders_created_at    ON orders(created_at DESC);
CREATE INDEX idx_orders_coupon_code   ON orders(coupon_code);

CREATE TABLE order_items (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id          uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id        uuid REFERENCES products(id) ON DELETE RESTRICT,
  name_ar           text NOT NULL,                -- snapshot at order time
  name_en           text,
  image_storage_key text,                         -- resolved to a signed URL by the API
  price             bigint NOT NULL CHECK (price >= 0),
  old_price         bigint CHECK (old_price IS NULL OR old_price >= price),
  quantity          integer NOT NULL CHECK (quantity > 0),
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_order_items_order  ON order_items(order_id);
CREATE INDEX idx_order_items_product ON order_items(product_id);

-- Coupon usage ledger — one row per coupon application on an order.
CREATE TABLE coupon_usages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id       uuid NOT NULL REFERENCES coupons(id) ON DELETE RESTRICT,
  code            text NOT NULL,                  -- snapshot
  customer_phone  text NOT NULL,                  -- normalized phone that used it
  order_id        uuid NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
  discount        bigint NOT NULL CHECK (discount >= 0),
  order_total     bigint NOT NULL CHECK (order_total >= 0),
  used_at         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_coupon_usages_coupon        ON coupon_usages(coupon_id);
CREATE INDEX idx_coupon_usages_coupon_phone  ON coupon_usages(coupon_id, customer_phone);

-- ===========================================================================
-- 8) INSTALLMENTS (تقسيط)
-- ===========================================================================

CREATE TABLE installment_requests (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number  text NOT NULL UNIQUE,           -- TB-INS-1001...
  status          installment_status NOT NULL DEFAULT 'pending',
  status_history  jsonb NOT NULL DEFAULT '[]'::jsonb,
  customer_name   text NOT NULL,
  customer_phone  text NOT NULL,                  -- normalized 0XXXXXXXXX
  province        text NOT NULL,
  city            text NOT NULL,
  customer_address text NOT NULL,
  national_id     text NOT NULL,                  -- رقم الهوية الوطنية
  job             text NOT NULL,
  monthly_salary  bigint NOT NULL CHECK (monthly_salary >= 0),
  employer        text NOT NULL,
  product_id      uuid REFERENCES products(id) ON DELETE SET NULL,
  product_name    text NOT NULL,                  -- snapshot
  product_price   bigint NOT NULL CHECK (product_price >= 0),
  down_payment    bigint NOT NULL CHECK (down_payment >= 0),
  months          integer NOT NULL CHECK (months IN (6, 12, 18, 24)),
  monthly_payment bigint NOT NULL CHECK (monthly_payment >= 0),
  notes           text,
  assigned_to     uuid REFERENCES users(id) ON DELETE SET NULL,
  internal_notes  text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE INDEX idx_installments_status    ON installment_requests(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_installments_phone     ON installment_requests(customer_phone);
CREATE INDEX idx_installments_assigned  ON installment_requests(assigned_to) WHERE assigned_to IS NOT NULL;
CREATE INDEX idx_installments_created   ON installment_requests(created_at DESC);

-- ===========================================================================
-- 9) REPAIRS (صيانة)
-- ===========================================================================

CREATE TABLE repair_requests (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number      text NOT NULL UNIQUE,       -- TB-RPR-1001...
  status              repair_status NOT NULL DEFAULT 'received',
  status_history      jsonb NOT NULL DEFAULT '[]'::jsonb,  -- [{status, at, by, byName, note}]
  customer_name       text NOT NULL,
  customer_phone      text NOT NULL,              -- normalized 0XXXXXXXXX
  alt_phone           text,
  governorate         text NOT NULL,
  city                text NOT NULL,
  customer_address    text NOT NULL,
  preferred_contact   text,
  preferred_pickup    text,
  preferred_date      text,
  device_type         text NOT NULL,              -- phone | tablet | laptop | smart_watch | other
  device_brand        text NOT NULL,
  device_model        text NOT NULL,
  device_color        text,
  device_serial       text,
  device_imei         text,
  device_warranty_status text,
  device_purchase_date  text,
  problem_category    text NOT NULL,
  problem_description text NOT NULL,
  problem_accessories jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes               text,
  technician_id       uuid REFERENCES users(id) ON DELETE SET NULL,
  technician_name     text,                       -- snapshot
  assigned_at         timestamptz,
  completed_at        timestamptz,
  estimated_cost      bigint CHECK (estimated_cost IS NULL OR estimated_cost >= 0),
  final_cost          bigint CHECK (final_cost IS NULL OR final_cost >= 0),
  cost_breakdown      jsonb NOT NULL DEFAULT '[]'::jsonb,   -- [{label, amount}]
  parts_used          jsonb NOT NULL DEFAULT '[]'::jsonb,   -- [{name, quantity, unitPrice}]
  technician_notes    text,
  internal_notes      text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz
);

CREATE INDEX idx_repairs_status       ON repair_requests(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_repairs_phone        ON repair_requests(customer_phone);
CREATE INDEX idx_repairs_technician   ON repair_requests(technician_id) WHERE technician_id IS NOT NULL;
CREATE INDEX idx_repairs_device_type  ON repair_requests(device_type);
CREATE INDEX idx_repairs_brand        ON repair_requests(device_brand);
CREATE INDEX idx_repairs_created      ON repair_requests(created_at DESC);

-- ===========================================================================
-- 10) WARRANTIES + CLAIMS
-- ===========================================================================

CREATE TABLE warranties (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  warranty_number     text NOT NULL UNIQUE,       -- TB-WRN-1001...
  order_id            uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  order_number        text NOT NULL,              -- snapshot
  invoice_number      text NOT NULL,              -- invoice == order number
  product_id          uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  product_name        text NOT NULL,              -- snapshot
  product_image_storage_key text,                 -- resolved to signed URL by the API
  brand               text,
  serial_number       text,                       -- IMEI / serial (filled by staff)
  customer_name       text NOT NULL,              -- snapshot
  customer_phone      text NOT NULL,              -- snapshot (ownership check)
  purchase_date       timestamptz NOT NULL,
  warranty_start_date timestamptz NOT NULL,
  warranty_end_date   timestamptz NOT NULL,
  warranty_months     integer NOT NULL CHECK (warranty_months > 0),
  status              warranty_status NOT NULL DEFAULT 'active',
  terms               text,
  timeline            jsonb NOT NULL DEFAULT '[]'::jsonb,  -- [{status, at, byName, note}]
  notes               text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz,
  CHECK (warranty_end_date > warranty_start_date),
  CHECK (invoice_number = order_number)
);

CREATE INDEX idx_warranties_order   ON warranties(order_id);
CREATE INDEX idx_warranties_order_number ON warranties(order_number);
CREATE INDEX idx_warranties_phone   ON warranties(customer_phone);
CREATE INDEX idx_warranties_status  ON warranties(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_warranties_expiry  ON warranties(warranty_end_date);

CREATE TABLE warranty_claims (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_number    text NOT NULL UNIQUE,           -- TB-CLM-1001...
  warranty_id     uuid NOT NULL REFERENCES warranties(id) ON DELETE CASCADE,
  warranty_number text NOT NULL,                  -- snapshot
  status          warranty_claim_status NOT NULL DEFAULT 'pending',
  issue           text NOT NULL,
  diagnosis       text,
  resolution      text,
  repair_type     text CHECK (repair_type IN ('repair', 'replace')),
  assigned_to     uuid REFERENCES users(id) ON DELETE SET NULL,
  assigned_name   text,                           -- snapshot
  timeline        jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes           text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE INDEX idx_warranty_claims_warranty  ON warranty_claims(warranty_id);
CREATE INDEX idx_warranty_claims_status    ON warranty_claims(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_warranty_claims_assigned  ON warranty_claims(assigned_to) WHERE assigned_to IS NOT NULL;

-- ===========================================================================
-- 11) INQUIRIES & WISHLIST
-- ===========================================================================

CREATE TABLE inquiries (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  phone       text NOT NULL,
  email       text,
  subject     text NOT NULL,
  message     text NOT NULL,
  status      inquiry_status NOT NULL DEFAULT 'new',
  read_at     timestamptz,
  reply_notes text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz,
  CHECK (status <> 'read' OR read_at IS NOT NULL)
);

CREATE INDEX idx_inquiries_status   ON inquiries(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_inquiries_phone    ON inquiries(phone);
CREATE INDEX idx_inquiries_created  ON inquiries(created_at DESC);

CREATE TABLE wishlist_items (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  added_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

CREATE INDEX idx_wishlist_product ON wishlist_items(product_id);

-- ===========================================================================
-- 12) CMS / STORE CONFIGURATION
-- ===========================================================================

CREATE TABLE cms_content (
  key        text PRIMARY KEY,                    -- hero | about | contact | social | footer | seo | settings | homeSections
  value      jsonb NOT NULL,
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE cms_banners (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text NOT NULL,
  subtitle    text,
  image_file_id uuid REFERENCES file_metadata(id) ON DELETE SET NULL,
  link        text,
  active      boolean NOT NULL DEFAULT true,
  position    integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  start_at    timestamptz,
  end_at      timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz,
  CHECK (end_at IS NULL OR start_at IS NULL OR end_at > start_at)
);

CREATE INDEX idx_cms_banners_active ON cms_banners(position) WHERE active AND deleted_at IS NULL;

CREATE TABLE cms_policies (
  key        text PRIMARY KEY,                    -- privacy | terms | return | shipping
  title      text NOT NULL,
  content    text NOT NULL,
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE store_sections (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key text NOT NULL,                      -- phones | newArrivals | laptops | ...
  label       text NOT NULL,
  enabled     boolean NOT NULL DEFAULT true,
  title       text,
  eyebrow     text,
  brands      jsonb NOT NULL DEFAULT '[]'::jsonb,
  max_count   integer CHECK (max_count IS NULL OR max_count > 0),
  rail_count  integer CHECK (rail_count IS NULL OR rail_count > 0),
  product_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  position    integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  updated_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (section_key, position)
);

CREATE INDEX idx_store_sections_position ON store_sections(position);

-- Singleton store settings (shipping fees + sequential counters).
CREATE TABLE store_settings (
  id                      smallint PRIMARY KEY CHECK (id = 1),
  karbala_fee             bigint NOT NULL CHECK (karbala_fee >= 0),
  other_fee               bigint NOT NULL CHECK (other_fee >= 0),
  last_order_number       bigint NOT NULL DEFAULT 0 CHECK (last_order_number >= 0),
  last_customer_number    bigint NOT NULL DEFAULT 0 CHECK (last_customer_number >= 0),
  last_installment_number bigint NOT NULL DEFAULT 0 CHECK (last_installment_number >= 0),
  last_repair_number      bigint NOT NULL DEFAULT 0 CHECK (last_repair_number >= 0),
  last_warranty_number    bigint NOT NULL DEFAULT 0 CHECK (last_warranty_number >= 0),
  last_warranty_claim_number bigint NOT NULL DEFAULT 0 CHECK (last_warranty_claim_number >= 0),
  updated_at              timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app_settings (
  key        text PRIMARY KEY,                    -- e.g. firstAdminBootstrapped
  value      jsonb NOT NULL,
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ===========================================================================
-- 13) UPLOAD TICKETS — short-lived, single-use exchange for signed upload URLs
-- ===========================================================================

CREATE TABLE upload_tickets (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash  text NOT NULL UNIQUE,               -- SHA-256 of the random token
  kind        upload_ticket_kind NOT NULL,
  user_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  ip          inet,
  user_agent  text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  CHECK (expires_at > created_at),
  CHECK (used_at IS NULL OR used_at <= expires_at)
);

CREATE INDEX idx_upload_tickets_kind_time ON upload_tickets(kind, created_at DESC);
CREATE INDEX idx_upload_tickets_user     ON upload_tickets(user_id);

-- ===========================================================================
-- 14) AUDIT LOG — append-only; the app role may INSERT/SELECT only,
--     and a trigger blocks UPDATE/DELETE/TRUNCATE even for the owner.
-- ===========================================================================

CREATE TABLE audit_logs (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_role    user_role,
  action        text NOT NULL,                    -- login | logout | order.update | file.download | ...
  resource      text NOT NULL,                    -- orders | files | employees | ...
  resource_id   uuid,
  details       jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip            inet,
  user_agent    text,
  result        audit_result NOT NULL DEFAULT 'success',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_actor    ON audit_logs(actor_user_id, created_at DESC);
CREATE INDEX idx_audit_resource ON audit_logs(resource, resource_id);
CREATE INDEX idx_audit_action   ON audit_logs(action, created_at DESC);
CREATE INDEX idx_audit_created  ON audit_logs(created_at DESC);

-- ===========================================================================
-- 15) MIGRATION TRACKING
-- ===========================================================================

CREATE TABLE schema_migrations (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text NOT NULL UNIQUE,
  applied_at timestamptz NOT NULL DEFAULT now()
);

COMMIT;
