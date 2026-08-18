# backend/ — PostgreSQL Enterprise layer (Phase 2, design only)

Target architecture (migrated gradually — Convex keeps serving the site until
every phase is verified):

```
React frontend (unchanged)
        ↓ useQuery/useMutation (today) → later: fetch() to /api/v1
Secure API Layer (TypeScript + Node.js, modular: auth, orders, files, ...)
        ↓ parameterized queries (pg)
PostgreSQL  ──  Private Object Storage (S3-compatible, signed URLs only)
```

This directory currently contains **schema + policy design and tests only**.
No data migration, no frontend switch, no Convex changes.

## Migrations (apply in order)

| File | Purpose |
|---|---|
| `0001_init_schema.sql` | All tables, enums, FKs, UNIQUEs, CHECKs, indexes, soft-delete |
| `0002_seed_rbac.sql` | Roles + permissions + role→permission mapping (mirrors `src/convex/roles.ts`) |
| `0003_audit_and_triggers.sql` | `updated_at` triggers, row-level audit trigger, append-only audit guard |
| `0004_grants.sql` | Least-privilege roles: `app_migrator` (DDL) vs `app_runtime` (DML-only, append-only audit) |
| `0005_search_and_counters.sql` | `pg_trgm` search indexes + race-free `next_sequence_number()` |

> **Ordering rule (0001):** FK targets must be created before the referencing
> table — `coupons` is defined before `orders`, `coupon_usages` after both.

## Convex → PostgreSQL field mapping (compatibility layer reference)

The frontend keeps its current data shapes; the future API layer translates
them. Timestamps: Convex epoch-ms (`number`) ⇄ SQL `timestamptz`. Money:
Convex `number` (IQD) ⇄ SQL `bigint`.

| Convex table / field (src/convex/schema.ts) | SQL table / column |
|---|---|
| `users.email`, `users.isAnonymous` | `users.email` (text UNIQUE), `users.is_anonymous` (boolean) |
| `users.role` | `roles.key` via `users`→(app-level RBAC); role stored on the user in the API session |
| `users.joined/jobTitle/phone/address/notes/lastLogin` | `employees.joined_at/job_title/phone/address/notes/last_login_at` |
| `users.suspendedAt / suspendedBy` | `employees.suspended_at / suspended_by` (enforced server-side) |
| auth `sessions` | `sessions` (token hash, httpOnly cookie, rotation, revocation) |
| `staffOtpCodes` | `otp_codes` (hashed, expiring, single-use, attempt-limited) |
| `products` (`nameAr`, `oldPrice`, `stockQuantity`, `specs`, `images[]`) | `products` (`name_ar`, `old_price`, `stock_quantity`, `specs`, `product_images` + `file_metadata`) |
| `orders` (`orderNumber`, `customer.*`, `items[]`, `coupon.*`) | `orders` + `order_items` + `coupon_usages` (snapshots preserved) |
| `customers` (`firstOrderDate`, `lastOrderDate`) | `customers` (`first_order_at`, `last_order_at`) |
| `inquiries` | `inquiries` |
| `storeSettings` counters | `store_settings` (atomic via `next_sequence_number`) |
| `installmentRequests` (`customer.*`, `financial.*`, `installment.*`, `documents[]`) | `installment_requests` (flattened) + `file_metadata` |
| `repairRequests` (`customer.*`, `device.*`, `problem.*`, `images[]`) | `repair_requests` (flattened) + `file_metadata` |
| `warranties` + `warrantyClaims` | `warranties` + `warranty_claims` (snapshot fields kept) |
| `coupons` + `couponUsages` | `coupons` + `coupon_usages` |
| `wishlistItems` | `wishlist_items` |
| `cmsContent/cmsBanners/cmsPolicies/storeSections` | `cms_content/cms_banners/cms_policies/store_sections` |
| `appSettings` | `app_settings` |
| `uploadTickets` | `upload_tickets` (token hashed) |
| Convex Storage ids / urls | `file_metadata.storage_key` — opaque object key, **no public URLs ever stored** |

## Security mechanisms designed in

- **Files:** objects live in Private Object Storage; Postgres stores only
  opaque keys + metadata. Every download goes through the API →
  authenticate → authorize (permission + resource ownership) → short-lived
  signed URL. Knowing a `fileId`/`storageKey` alone yields nothing. Personal
  uploads are owner-only (ownership alone grants access); staff resources
  (installment/repair/product/banner/warranty/order) additionally require
  `files.read` and, for assignments, `assignedTo`/`technicianId` matches.
- **Audit:** `audit_logs` is append-only (role REVOKE + triggers blocking
  UPDATE/DELETE/TRUNCATE even for the owner); row-level change capture writes
  actor (`SET LOCAL app.actor_user_id`), action, resource, resource_id, IP, UA.
- **Auth:** Argon2id password hashes, httpOnly session cookies with rotation +
  revocation, `password_reset_tokens` (hashed, single-use), `mfa_totp`
  (AEAD-encrypted secret, recovery codes hashed), `login_attempts` ledger for
  brute-force controls, `rate_limit_buckets` for server-side rate limits.
- **RBAC:** app-level `roles`/`permissions`/`role_permissions` +
  `employee_permissions` overrides + `employee_sections`, enforced in the API
  layer — never trusted from the frontend.

## Tests

```bash
node backend/tests/run-all.js
```

- `run-db-tests.js` — in-memory PostgreSQL (pg-mem) against `0001`/`0002` and
  the emulatable parts of `0003`: FK + RESTRICT/CASCADE/SET NULL, CHECK,
  UNIQUE, ENUM, NOT NULL, identity, RBAC seed, transactions. pg-mem quirks
  are handled inside `apply-migrations.js` **for the in-memory run only**
  (the production migrations stay byte-identical):
  - `gen_random_uuid()` is registered `impure: true` (pg-mem memoizes
    function results by default, which would give every seeded row the same id);
  - the `WITH … INSERT` CTE prefix of the super_admin seed is stripped
    (unused CTEs) and the three `role_permissions` seeds are rewritten from
    scalar subqueries to an equivalent JOIN form with uniquely aliased
    columns (pg-mem mis-types scalar subqueries as arrays and maps INSERT
    targets by select-column name);
  - `BEGIN`/`COMMIT`/`ROLLBACK` only work when their statements share one
    call, so transaction tests run the sequence as a single statement.
  Constructs pg-mem cannot parse (extensions, `GENERATED ALWAYS AS IDENTITY`,
  `DO $$` blocks, plpgsql triggers, `pg_trgm`, `RETURNING … INTO`, role
  grants) are listed per-migration as **not emulated** and are covered by
  source-level assertions here plus a real-Postgres integration suite in
  Phase 3+.
- `run-policy-tests.js` — pure-JS authorization policy tests (RBAC +
  resource-level file access + suspension), the exact rules the API layer
  will enforce.
