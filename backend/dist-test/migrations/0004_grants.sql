-- ============================================================================
-- 0004_grants.sql
-- Least-privilege PostgreSQL roles.
--
--   app_migrator  : owns the schema, runs DDL migrations. Never used by the
--                   API runtime.
--   app_runtime   : the API's connection role. DML only — no DDL, no CREATE,
--                   no table ownership. audit_logs is INSERT/SELECT only
--                   (UPDATE/DELETE/TRUNCATE additionally blocked by triggers
--                   from 0003, defense in depth).
--
-- The API runtime must connect with app_runtime. Separate credentials are
-- provisioned outside this file (Secret Manager), never in the frontend.
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_migrator') THEN
    CREATE ROLE app_migrator NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    CREATE ROLE app_runtime NOLOGIN;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO app_runtime;

-- DML on all current tables...
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_runtime;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_runtime;

-- ...except audit_logs is append-only for the runtime role.
REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM app_runtime;

-- Future tables created by the migrator are automatically readable/writable
-- by the runtime (so new migrations never silently lock the API out).
ALTER DEFAULT PRIVILEGES FOR ROLE app_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE app_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO app_runtime;

COMMIT;
