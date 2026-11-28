-- Migration 011: REVERSIBLE Cleanup of Duplicate Parent Stock Records
-- PREPARED FOR USER REVIEW ONLY. DO NOT EXECUTE WITHOUT EXPLICIT APPROVAL.
-- Generated: 2026-11-28
-- Target: Removes duplicate product_stock records where variant_id IS NULL for variable products
-- Safety: Full rollback script included below.

BEGIN;

-- 1. Create a safe temporary backup table before modifying any records
CREATE TABLE IF NOT EXISTS public._backup_duplicate_parent_product_stock_20261128 AS
SELECT ps.*
FROM public.product_stock ps
WHERE ps.variant_id IS NULL
  AND EXISTS (
    SELECT 1 FROM public.product_variants pv
    WHERE pv.product_id = ps.product_id
  );

-- 2. Delete only the duplicate parent rows from product_stock
-- (Variants retain 100% of their individual quantities intact)
DELETE FROM public.product_stock ps
WHERE ps.variant_id IS NULL
  AND EXISTS (
    SELECT 1 FROM public.product_variants pv
    WHERE pv.product_id = ps.product_id
  );

-- 3. Verification Assertion: Ensure no variable product is left without variant rows
DO $$
DECLARE
  v_orphan_count integer;
BEGIN
  SELECT count(*) INTO v_orphan_count
  FROM public.products p
  WHERE EXISTS (SELECT 1 FROM public.product_variants pv WHERE pv.product_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM public.product_stock ps WHERE ps.product_id = p.id AND ps.variant_id IS NOT NULL);
  
  IF v_orphan_count > 0 THEN
    RAISE EXCEPTION 'Rollback safety trip: % variable products have no variant stock records!', v_orphan_count;
  END IF;
END $$;

COMMIT;

/*
================================================================================
ROLLBACK SCRIPT (In case restoration is ever requested by Marco):
================================================================================
BEGIN;
INSERT INTO public.product_stock (id, product_id, variant_id, origin_id, quantity, is_active, reserved_quantity, updated_at)
SELECT id, product_id, variant_id, origin_id, quantity, is_active, reserved_quantity, updated_at
FROM public._backup_duplicate_parent_product_stock_20261128
ON CONFLICT (product_id, COALESCE(variant_id, '00000000-0000-0000-0000-000000000000'::uuid), origin_id)
DO UPDATE SET quantity = EXCLUDED.quantity, is_active = EXCLUDED.is_active;
COMMIT;
================================================================================
*/
