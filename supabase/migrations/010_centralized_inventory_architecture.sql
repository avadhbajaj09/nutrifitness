-- Migration 010: Centralized Inventory Transaction System & Ledger
-- Single Source of Truth, Row-Level Locking, Transaction Idempotency, Reservations

BEGIN;

-- 1. Immutable Audit Ledger
CREATE TABLE IF NOT EXISTS public.inventory_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id text NOT NULL UNIQUE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE CASCADE,
  origin_id text NOT NULL CHECK (origin_id IN ('GENEVA', 'PORTUGAL')),
  delta integer NOT NULL,
  previous_quantity integer NOT NULL,
  new_quantity integer NOT NULL,
  reason text NOT NULL CHECK (reason IN ('ONLINE_SALE', 'POS_SALE', 'ORDER_CANCELLED', 'REFUND_RESTOCK', 'MANUAL_ADJUSTMENT', 'RESERVATION_EXPIRED', 'TRANSFER', 'STOCK_DEFICIT')),
  reference_type text NOT NULL CHECK (reference_type IN ('STRIPE_SESSION', 'POS_TICKET', 'ADMIN_ORDER', 'RETURN', 'MANUAL', 'DEFICIT_LOG')),
  reference_id text NOT NULL,
  actor text NOT NULL,
  is_override boolean NOT NULL DEFAULT false,
  override_reason text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS idx_inventory_ledger_prod ON public.inventory_ledger(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_ledger_ref ON public.inventory_ledger(reference_id);
CREATE INDEX IF NOT EXISTS idx_inventory_ledger_tx ON public.inventory_ledger(transaction_id);

ALTER TABLE public.inventory_ledger ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.inventory_ledger FROM anon, authenticated;
GRANT SELECT, INSERT ON public.inventory_ledger TO service_role;

-- 2. Inventory Reservations (with TTL expiration and recovery)
CREATE TABLE IF NOT EXISTS public.inventory_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_key text NOT NULL UNIQUE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE CASCADE,
  origin_id text NOT NULL CHECK (origin_id IN ('GENEVA', 'PORTUGAL')),
  quantity integer NOT NULL CHECK (quantity > 0),
  status text NOT NULL CHECK (status IN ('active', 'committed', 'released', 'expired')) DEFAULT 'active',
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS idx_inv_res_active ON public.inventory_reservations(status, expires_at) WHERE status = 'active';

ALTER TABLE public.inventory_reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.inventory_reservations FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.inventory_reservations TO service_role;

-- 3. Unified Atomic Stored Procedure: rpc_execute_inventory_transaction
CREATE OR REPLACE FUNCTION public.rpc_execute_inventory_transaction(payload jsonb, p_actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_prod public.products%ROWTYPE;
  v_var public.product_variants%ROWTYPE;
  v_stock public.product_stock%ROWTYPE;
  v_prior_ledger public.inventory_ledger%ROWTYPE;
  v_tx_id text := payload->>'idempotency_key';
  v_action text := COALESCE(payload->>'action', 'DEDUCT'); -- DEDUCT, RESTOCK, SET_QUANTITY
  v_origin text := COALESCE(payload->>'origin', 'GENEVA');
  v_qty integer := COALESCE((payload->>'quantity')::integer, 0);
  v_reason text := COALESCE(payload->>'reason', 'MANUAL_ADJUSTMENT');
  v_ref_type text := COALESCE(payload->>'reference_type', 'MANUAL');
  v_ref_id text := COALESCE(payload->>'reference_id', 'UNKNOWN');
  v_allow_negative boolean := COALESCE((payload->>'allow_negative')::boolean, false);
  v_override_reason text := payload->>'override_reason';
  v_record_deficit boolean := COALESCE((payload->>'record_deficit_if_insufficient')::boolean, false);
  v_prod_hint text := payload->>'productId';
  v_var_hint text := COALESCE(payload->>'variantId', payload->>'variantSku', payload->>'sku');
  v_resolved_var_id uuid := NULL;
  v_delta integer;
  v_new_quantity integer;
  v_ledger_id uuid;
  v_clean_prod_id text;
  v_has_variants boolean := false;
BEGIN
  -- A. Validation of core payload
  IF v_tx_id IS NULL OR TRIM(v_tx_id) = '' THEN
    RAISE EXCEPTION 'Idempotency key is required' USING ERRCODE = '22023';
  END IF;
  IF v_origin NOT IN ('GENEVA', 'PORTUGAL') THEN
    RAISE EXCEPTION 'Invalid origin: %', v_origin USING ERRCODE = '22023';
  END IF;
  IF v_action NOT IN ('DEDUCT', 'RESTOCK', 'SET_QUANTITY') THEN
    RAISE EXCEPTION 'Invalid inventory action: %', v_action USING ERRCODE = '22023';
  END IF;
  IF v_action IN ('DEDUCT', 'RESTOCK') AND v_qty <= 0 THEN
    RAISE EXCEPTION 'Quantity must be positive for action %', v_action USING ERRCODE = '22023';
  END IF;

  -- A2. Strict Negative Stock Override Security & Justification
  IF v_allow_negative THEN
    IF p_actor IN ('stripe_webhook', 'anon', 'system', 'customer') THEN
      RAISE EXCEPTION 'Negative stock override is prohibited for automated/anonymous actor: %', p_actor USING ERRCODE = '42501';
    END IF;
    IF v_override_reason IS NULL OR LENGTH(TRIM(v_override_reason)) < 3 THEN
      RAISE EXCEPTION 'Override reason is mandatory when authorizing negative stock adjustments' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- B. Transaction-level Idempotency Check with Advisory Lock
  PERFORM pg_advisory_xact_lock(hashtextextended(v_tx_id, 0));
  SELECT * INTO v_prior_ledger FROM public.inventory_ledger WHERE transaction_id = v_tx_id;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'success', true,
      'status', 'ALREADY_PROCESSED',
      'idempotency_key', v_tx_id,
      'previous_quantity', v_prior_ledger.previous_quantity,
      'new_quantity', v_prior_ledger.new_quantity,
      'delta', v_prior_ledger.delta,
      'ledger_id', v_prior_ledger.id
    );
  END IF;

  -- C. Deterministic Product Resolution
  v_clean_prod_id := regexp_replace(v_prod_hint, '^prod-', '');
  SELECT * INTO v_prod FROM public.products
  WHERE id::text = v_prod_hint
     OR id::text = v_clean_prod_id
     OR woo_id = v_clean_prod_id
     OR slug = v_prod_hint
     OR sku = v_prod_hint
  ORDER BY (id::text = v_prod_hint) DESC
  LIMIT 1;

  IF v_prod.id IS NULL THEN
    RAISE EXCEPTION 'Product not found for hint: %', v_prod_hint USING ERRCODE = 'P0002';
  END IF;

  -- D. Deterministic Variant Resolution (Handles simple products and synthetic var hints safely)
  SELECT EXISTS(SELECT 1 FROM public.product_variants WHERE product_id = v_prod.id) INTO v_has_variants;

  IF v_has_variants THEN
    IF v_var_hint IS NOT NULL AND TRIM(v_var_hint) <> '' THEN
      SELECT * INTO v_var FROM public.product_variants
      WHERE product_id = v_prod.id
        AND (id::text = v_var_hint
          OR id::text = regexp_replace(v_var_hint, '^var-', '')
          OR sku = v_var_hint
          OR woo_id = regexp_replace(v_var_hint, '^var-', '')
          OR lower(trim(attribute_value)) = lower(trim(v_var_hint)))
      ORDER BY (id::text = v_var_hint) DESC
      LIMIT 1;

      IF v_var.id IS NOT NULL THEN
        v_resolved_var_id := v_var.id;
      ELSE
        -- Fallback to first variant if simple product converted or single variant exists
        SELECT id INTO v_resolved_var_id FROM public.product_variants WHERE product_id = v_prod.id ORDER BY id ASC LIMIT 1;
      END IF;
    ELSE
      -- Product has variants but none specified: select first default variant
      SELECT id INTO v_resolved_var_id FROM public.product_variants WHERE product_id = v_prod.id ORDER BY id ASC LIMIT 1;
    END IF;
  ELSE
    -- Simple product: variant_id MUST be null in product_stock
    v_resolved_var_id := NULL;
  END IF;

  -- E. Row Lock on product_stock (Single Source of Truth)
  SELECT * INTO v_stock FROM public.product_stock
  WHERE product_id = v_prod.id
    AND variant_id IS NOT DISTINCT FROM v_resolved_var_id
    AND origin_id = v_origin
  FOR UPDATE;

  -- If product_stock record does not exist yet for this variant/location, create it safely
  IF v_stock.id IS NULL THEN
    INSERT INTO public.product_stock (product_id, variant_id, origin_id, quantity, is_active, reserved_quantity)
    VALUES (v_prod.id, v_resolved_var_id, v_origin, 0, true, 0)
    RETURNING * INTO v_stock;
  END IF;

  -- F. Calculate New Stock & Enforce Safety Invariants
  IF v_action = 'DEDUCT' THEN
    v_delta := -v_qty;
    v_new_quantity := v_stock.quantity - v_qty;
    IF v_new_quantity < 0 AND NOT v_allow_negative THEN
      IF v_record_deficit THEN
        INSERT INTO public.inventory_ledger (
          transaction_id, product_id, variant_id, origin_id, delta,
          previous_quantity, new_quantity, reason, reference_type,
          reference_id, actor, is_override, override_reason
        ) VALUES (
          v_tx_id, v_prod.id, v_resolved_var_id, v_origin, 0,
          v_stock.quantity, v_stock.quantity, 'STOCK_DEFICIT', 'DEFICIT_LOG',
          v_ref_id, COALESCE(p_actor, 'system'), true,
          format('STOCK DEFICIT: Paid order %s requested %s units, but only %s available', v_ref_id, v_qty, v_stock.quantity)
        ) RETURNING id INTO v_ledger_id;

        RETURN jsonb_build_object(
          'success', false,
          'status', 'STOCK_DEFICIT_RECORDED',
          'error', format('Stock insuffisant après paiement pour %s: disponible %s, demandé %s', v_prod.name, v_stock.quantity, v_qty),
          'current_quantity', v_stock.quantity,
          'requested_quantity', v_qty,
          'deficit', v_qty - v_stock.quantity,
          'productId', v_prod.id,
          'variantId', v_resolved_var_id,
          'ledger_id', v_ledger_id
        );
      END IF;

      RETURN jsonb_build_object(
        'success', false,
        'status', 'INSUFFICIENT_STOCK',
        'error', format('Stock insuffisant pour %s: disponible %s, demandé %s', v_prod.name, v_stock.quantity, v_qty),
        'current_quantity', v_stock.quantity,
        'requested_quantity', v_qty,
        'productId', v_prod.id,
        'variantId', v_resolved_var_id
      );
    END IF;
  ELSIF v_action = 'RESTOCK' THEN
    v_delta := v_qty;
    v_new_quantity := v_stock.quantity + v_qty;
  ELSIF v_action = 'SET_QUANTITY' THEN
    v_delta := v_qty - v_stock.quantity;
    v_new_quantity := v_qty;
    IF v_new_quantity < 0 AND NOT v_allow_negative THEN
      RAISE EXCEPTION 'Stock quantity cannot be set to negative: %', v_new_quantity USING ERRCODE = '22023';
    END IF;
  END IF;

  -- G. Atomic Update to product_stock (fires trg_sync_product_stock_changes to sync products & variants)
  UPDATE public.product_stock
  SET quantity = v_new_quantity,
      is_active = (v_new_quantity > 0),
      updated_at = clock_timestamp()
  WHERE id = v_stock.id;

  -- H. Atomic Sync to fulfillment_stock (keeps fulfillment engine synchronized)
  IF EXISTS (
    SELECT 1 FROM public.fulfillment_stock
    WHERE product_id = v_prod.id::text
      AND variant_sku IS NOT DISTINCT FROM v_var.sku
      AND origin_id = v_origin
  ) THEN
    UPDATE public.fulfillment_stock
    SET quantity = v_new_quantity,
        product_sku = COALESCE(v_prod.sku, v_prod.id::text),
        updated_at = clock_timestamp()
    WHERE product_id = v_prod.id::text
      AND variant_sku IS NOT DISTINCT FROM v_var.sku
      AND origin_id = v_origin;
  ELSE
    INSERT INTO public.fulfillment_stock (product_id, product_sku, variant_sku, origin_id, quantity, updated_at)
    VALUES (
      v_prod.id::text,
      COALESCE(v_prod.sku, v_prod.id::text),
      v_var.sku,
      v_origin,
      v_new_quantity,
      clock_timestamp()
    );
  END IF;

  -- I. Append Immutable Ledger Entry
  INSERT INTO public.inventory_ledger (
    transaction_id, product_id, variant_id, origin_id, delta,
    previous_quantity, new_quantity, reason, reference_type,
    reference_id, actor, is_override, override_reason
  ) VALUES (
    v_tx_id, v_prod.id, v_resolved_var_id, v_origin, v_delta,
    v_stock.quantity, v_new_quantity, v_reason, v_ref_type,
    v_ref_id, COALESCE(p_actor, 'system'),
    (v_new_quantity < 0 OR v_allow_negative),
    v_override_reason
  ) RETURNING id INTO v_ledger_id;

  -- J. Update products updated_at for cache bust
  UPDATE public.products SET updated_at = clock_timestamp() WHERE id = v_prod.id;

  RETURN jsonb_build_object(
    'success', true,
    'status', 'PROCESSED',
    'idempotency_key', v_tx_id,
    'productId', v_prod.id,
    'variantId', v_resolved_var_id,
    'origin', v_origin,
    'previous_quantity', v_stock.quantity,
    'new_quantity', v_new_quantity,
    'delta', v_delta,
    'ledger_id', v_ledger_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_execute_inventory_transaction(jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_execute_inventory_transaction(jsonb, text) TO service_role;

-- 4. Expiration Cleanup Function for Expired Reservations
CREATE OR REPLACE FUNCTION public.rpc_cleanup_expired_reservations()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_res record;
  v_recovered_count integer := 0;
BEGIN
  FOR v_res IN
    SELECT * FROM public.inventory_reservations
    WHERE status = 'active' AND expires_at < clock_timestamp()
    FOR UPDATE
  LOOP
    -- Return quantity back to stock
    UPDATE public.product_stock
    SET quantity = quantity + v_res.quantity,
        reserved_quantity = GREATEST(0, reserved_quantity - v_res.quantity),
        updated_at = clock_timestamp()
    WHERE product_id = v_res.product_id
      AND variant_id IS NOT DISTINCT FROM v_res.variant_id
      AND origin_id = v_res.origin_id;

    -- Mark reservation expired
    UPDATE public.inventory_reservations
    SET status = 'expired', updated_at = clock_timestamp()
    WHERE id = v_res.id;

    -- Log recovery in ledger
    INSERT INTO public.inventory_ledger (
      transaction_id, product_id, variant_id, origin_id, delta,
      previous_quantity, new_quantity, reason, reference_type,
      reference_id, actor
    ) VALUES (
      'RECOVER:' || v_res.id::text, v_res.product_id, v_res.variant_id, v_res.origin_id, v_res.quantity,
      0, v_res.quantity, 'RESERVATION_EXPIRED', 'ADMIN_ORDER',
      v_res.reservation_key, 'system_ttl_daemon'
    );

    v_recovered_count := v_recovered_count + 1;
  END LOOP;

  RETURN jsonb_build_object('success', true, 'recovered_reservations', v_recovered_count);
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_cleanup_expired_reservations() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_cleanup_expired_reservations() TO service_role;

COMMIT;
