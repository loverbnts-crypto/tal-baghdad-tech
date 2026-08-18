-- ============================================================================
-- 0006_user_roles.sql
--
-- SCHEMA GAP found during Phase 3 build (recorded per Phase 3 rules):
--   0001_init_schema.sql defines `users` WITHOUT a role column and defines
--   roles / role_permissions / employee_permissions / employee_sections, but
--   provides NO linkage from a user to their app-level role. The API layer
--   therefore could never resolve whether a user is a customer, employee,
--   admin or super_admin.
--
-- Impact without this migration:
--   * authentication can confirm WHO you are but not WHAT you may do —
--     every staff endpoint would have to trust client-supplied roles (never
--     acceptable) or hard-code role inference in the API.
--   * "users.role" in the current Convex schema (src/convex/schema.ts) would
--     have no relational home.
--
-- Solution (additive only — no table redesigned, nothing removed):
--   a standard user_roles join table. Role resolution rule:
--     * a user with a granted user_roles row → that role's key
--     * a user without any granted row → 'customer' (the storefront default)
--   Super Admin / Admin / Employee are staff roles; `employees` (separate
--   account vs. employee-record design from 0001) carries the staff profile
--   incl. suspended_at, which is enforced server-side by every staff guard.
--
-- The future compatibility layer maps Convex `users.role` ⇄ this table
-- (INSERT/DELETE a user_roles row), and the Phase 3 API reads it at every
-- authenticated request — roles are never trusted from the frontend.
-- ============================================================================

BEGIN;

CREATE TABLE user_roles (
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id    uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  granted    boolean NOT NULL DEFAULT true,   -- future revocation without DELETE
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_id)
);

CREATE INDEX idx_user_roles_role ON user_roles(role_id) WHERE granted;

COMMIT;
