-- ============================================================================
-- 0005_search_and_counters.sql
-- 1) pg_trgm GIN indexes for every search pattern the current storefront and
--    admin panel actually uses (ILIKE '%...%' searches, phone lookups).
-- 2) next_sequence_number(kind): race-free sequential number generation
--    (TB-1001, C-1001, TB-INS-1001, ...) — mirrors the store_settings
--    counters in Convex, but made atomic with a single-row lock so two
--    concurrent orders can never receive the same number.
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Storefront product search (name_ar / name_en, ILIKE)
CREATE INDEX idx_products_name_ar_trgm ON products USING gin (name_ar gin_trgm_ops);
CREATE INDEX idx_products_name_en_trgm ON products USING gin (name_en gin_trgm_ops);

-- Admin: order lookup by number or phone
CREATE INDEX idx_orders_number_trgm ON orders USING gin (order_number gin_trgm_ops);
CREATE INDEX idx_orders_phone_trgm   ON orders USING gin (customer_phone gin_trgm_ops);

-- Admin: customer search by phone or name
CREATE INDEX idx_customers_phone_trgm ON customers USING gin (phone gin_trgm_ops);
CREATE INDEX idx_customers_name_trgm  ON customers USING gin (name gin_trgm_ops);

-- Warranty lookup (number + phone ownership check)
CREATE INDEX idx_warranties_number_trgm ON warranties USING gin (warranty_number gin_trgm_ops);
CREATE INDEX idx_warranties_phone_trgm  ON warranties USING gin (customer_phone gin_trgm_ops);

-- Repairs / installments phone lookups
CREATE INDEX idx_repairs_phone_trgm       ON repair_requests USING gin (customer_phone gin_trgm_ops);
CREATE INDEX idx_installments_phone_trgm  ON installment_requests USING gin (customer_phone gin_trgm_ops);

-- Inquiries phone
CREATE INDEX idx_inquiries_phone_trgm ON inquiries USING gin (phone gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- Sequential counter generator (transactional, race-free).
-- Usage: next_sequence_number('orders') inside the same transaction that
-- inserts the row. The single-row lock serializes concurrent writers.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION next_sequence_number(kind text) RETURNS bigint
LANGUAGE plpgsql
AS $$
DECLARE
  n bigint;
BEGIN
  -- Serialize all number generation on the singleton settings row.
  PERFORM id FROM store_settings WHERE id = 1 FOR UPDATE;

  CASE kind
    WHEN 'orders' THEN
      UPDATE store_settings SET last_order_number = last_order_number + 1
      RETURNING last_order_number INTO n;
    WHEN 'customers' THEN
      UPDATE store_settings SET last_customer_number = last_customer_number + 1
      RETURNING last_customer_number INTO n;
    WHEN 'installments' THEN
      UPDATE store_settings SET last_installment_number = last_installment_number + 1
      RETURNING last_installment_number INTO n;
    WHEN 'repairs' THEN
      UPDATE store_settings SET last_repair_number = last_repair_number + 1
      RETURNING last_repair_number INTO n;
    WHEN 'warranties' THEN
      UPDATE store_settings SET last_warranty_number = last_warranty_number + 1
      RETURNING last_warranty_number INTO n;
    WHEN 'warranty_claims' THEN
      UPDATE store_settings SET last_warranty_claim_number = last_warranty_claim_number + 1
      RETURNING last_warranty_claim_number INTO n;
    ELSE
      RAISE EXCEPTION 'unknown sequence kind: %', kind;
  END CASE;

  RETURN n;
END;
$$;

COMMIT;
