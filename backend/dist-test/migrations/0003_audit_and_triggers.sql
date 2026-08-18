-- ============================================================================
-- 0003_audit_and_triggers.sql
-- 1) set_updated_at() on every table that has updated_at.
-- 2) Row-level audit trigger on sensitive tables -> append-only audit_logs.
-- 3) Tamper-proofing trigger on audit_logs (blocks UPDATE/DELETE/TRUNCATE).
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1) updated_at maintenance
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    SELECT table_name FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'updated_at'
      AND table_name <> 'audit_logs'
    GROUP BY table_name
  LOOP
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()',
      t, t
    );
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2) Row-level audit of data changes on sensitive tables
--    The actor is injected by the app per-request:
--      SET LOCAL app.actor_user_id = '<uuid>';
--    (falls back to NULL when unset — e.g. system writes)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION audit_row_change() RETURNS trigger AS $$
DECLARE
  _actor uuid;
  _rid   uuid;
  _details jsonb;
BEGIN
  BEGIN
    _actor := NULLIF(current_setting('app.actor_user_id', true), '')::uuid;
  EXCEPTION WHEN OTHERS THEN
    _actor := NULL;
  END;

  _rid := COALESCE(NEW.id::uuid, OLD.id::uuid);

  IF TG_OP = 'DELETE' THEN
    _details := jsonb_build_object('old', to_jsonb(OLD));
  ELSIF TG_OP = 'UPDATE' THEN
    _details := jsonb_build_object('old', to_jsonb(OLD), 'new', to_jsonb(NEW));
  ELSE
    _details := jsonb_build_object('new', to_jsonb(NEW));
  END IF;

  INSERT INTO audit_logs (actor_user_id, action, resource, resource_id, details)
  VALUES (_actor, lower(TG_OP), TG_TABLE_NAME, _rid, _details);

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users', 'employees', 'customers', 'products', 'orders', 'coupons',
    'installment_requests', 'repair_requests', 'warranties',
    'warranty_claims', 'file_metadata'
  ]
  LOOP
    EXECUTE format(
      'CREATE TRIGGER trg_%s_audit AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION audit_row_change()',
      t, t
    );
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3) audit_logs is append-only — even the table owner cannot mutate history.
--    (Only the dedicated migration/admin connection with superuser may bypass.)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION block_audit_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only (action blocked: %)', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_append_only_row
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION block_audit_mutation();

CREATE TRIGGER trg_audit_append_only_truncate
  BEFORE TRUNCATE ON audit_logs
  FOR EACH STATEMENT EXECUTE FUNCTION block_audit_mutation();

COMMIT;
