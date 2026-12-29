-- Migration 013: Persist structured variant format (weight/size), prevent (flavor + format) collision, and sync product categories.

BEGIN;

ALTER TABLE public.product_variants
  ADD COLUMN IF NOT EXISTS format TEXT;

-- Safe non-destructive backfill of format labels where weight is embedded in attribute_value
UPDATE public.product_variants
SET format = CASE
  WHEN attribute_value ~* '\(4\s*kg\)' THEN '4 KG'
  WHEN attribute_value ~* '\(3\s*kg\)' THEN '3 KG'
  WHEN attribute_value ~* '\(2\.?3\s*kg\)' OR TRIM(LOWER(attribute_value)) = '2.3kg' THEN '2.3 kg'
  WHEN attribute_value ~* '\(1\.8\s*kg\)' THEN '1.8 KG'
  WHEN attribute_value ~* '\(2\s*kg\)' THEN '2 KG'
  WHEN TRIM(LOWER(attribute_value)) = '1kg' THEN '1 kg'
  ELSE format
END
WHERE (format IS NULL OR TRIM(format) = '')
  AND (
    attribute_value ~* '\((1\.8|2|2\.3|3|4)\s*kg\)'
    OR TRIM(LOWER(attribute_value)) IN ('1kg', '2.3kg')
  );

-- Link IGNITE 210G POUDRE to appropriate categories if unlinked
INSERT INTO public.product_categories (product_id, category_id)
SELECT 'ba2f1a93-f6d9-4659-8ab3-0d2c471fed2f'::uuid, c.id
FROM public.categories c
WHERE EXISTS (SELECT 1 FROM public.products p WHERE p.id = 'ba2f1a93-f6d9-4659-8ab3-0d2c471fed2f'::uuid)
  AND c.slug IN ('perte-de-poids', 'complements-perte-de-poids-metabolisme', 'avant-sport')
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.save_admin_product_full_legacy(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_raw_id TEXT := payload->>'id';
  v_prod_id UUID;
  v_woo_id TEXT := payload->>'woo_id';
  v_sku TEXT := payload->>'sku';
  v_name TEXT := payload->>'name';
  v_slug TEXT := payload->>'slug';
  v_brand TEXT := COALESCE(payload->>'brand', 'NutriFitness');
  v_base_price NUMERIC := COALESCE((payload->>'base_price')::NUMERIC, 0);
  v_compare_price NUMERIC := (payload->>'compare_at_price')::NUMERIC;
  v_main_location TEXT := COALESCE(payload->>'main_location', 'GENEVA');
  v_status TEXT := COALESCE(payload->>'status', 'published');
  v_images JSONB := COALESCE(payload->'images', '[]'::JSONB);
  v_gtin13 TEXT := payload->>'gtin13';
  v_short_desc TEXT := payload->>'short_description';
  v_desc TEXT := payload->>'description';
  v_ingredients TEXT := payload->>'ingredients';
  v_allergens TEXT := payload->>'allergens';
  v_usage TEXT := payload->>'usage_instructions';
  v_nutrition JSONB := payload->'nutrition';
  v_stock_gen INT := COALESCE((payload->>'stock_geneva')::INT, 0);
  v_stock_pt INT := COALESCE((payload->>'stock_portugal')::INT, 0);
  v_variants JSONB := payload->'variants';
  v_cat_slugs JSONB := payload->'category_slugs';
  v_cat_slug TEXT := NULLIF(TRIM(payload->>'category_slug'), '');
  v_user TEXT := COALESCE(payload->>'user', 'admin');
  v_elem JSONB;
  v_var_id UUID;
  v_var_raw_id TEXT;
  v_var_sku TEXT;
  v_var_flavor TEXT;
  v_var_format TEXT;
  v_var_price NUMERIC;
  v_var_compare NUMERIC;
  v_var_img TEXT;
  v_var_gen INT;
  v_var_pt INT;
  v_var_gtin TEXT;
  v_kept_var_ids UUID[] := ARRAY[]::UUID[];
  v_existing_id UUID;
  v_old_values JSONB := NULL;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  IF v_name IS NULL OR TRIM(v_name) = '' THEN
    RAISE EXCEPTION 'Product name is required';
  END IF;

  -- Resolve Product UUID
  IF v_raw_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
    v_prod_id := v_raw_id::UUID;
    SELECT id INTO v_existing_id FROM products WHERE id = v_prod_id;
  END IF;

  IF v_existing_id IS NULL AND v_slug IS NOT NULL AND TRIM(v_slug) <> '' THEN
    SELECT id INTO v_existing_id FROM products WHERE slug = v_slug LIMIT 1;
    IF v_existing_id IS NOT NULL THEN
      v_prod_id := v_existing_id;
    END IF;
  END IF;

  IF v_existing_id IS NULL AND v_raw_id IS NOT NULL THEN
    DECLARE
      v_clean TEXT := REGEXP_REPLACE(v_raw_id, '^prod-', '');
    BEGIN
      SELECT id INTO v_existing_id FROM products 
      WHERE woo_id = v_raw_id OR woo_id = v_clean OR sku = v_raw_id OR sku = v_clean
      LIMIT 1;
      IF v_existing_id IS NOT NULL THEN
        v_prod_id := v_existing_id;
      END IF;
    END;
  END IF;

  IF v_prod_id IS NULL THEN
    v_prod_id := gen_random_uuid();
  END IF;

  IF v_slug IS NULL OR TRIM(v_slug) = '' THEN
    v_slug := LOWER(REGEXP_REPLACE(REGEXP_REPLACE(v_name, '[^a-zA-Z0-9]+', '-', 'g'), '^-|-$', '', 'g'));
  END IF;

  IF v_sku IS NULL OR TRIM(v_sku) = '' THEN
    v_sku := COALESCE(v_raw_id, 'NF-' || SUBSTRING(v_prod_id::TEXT, 1, 8));
  END IF;

  -- A. Upsert to `products`
  IF v_existing_id IS NOT NULL THEN
    SELECT to_jsonb(p) INTO v_old_values FROM products p WHERE p.id = v_prod_id;

    UPDATE products
    SET 
      name = v_name,
      normalized_name = LOWER(TRIM(v_name)),
      slug = v_slug,
      type = CASE WHEN v_variants IS NOT NULL AND jsonb_array_length(v_variants) > 1 THEN 'variable' ELSE type END,
      brand = v_brand,
      base_price = v_base_price,
      compare_at_price = v_compare_price,
      main_location = v_main_location,
      status = v_status,
      images = v_images,
      gtin13 = v_gtin13,
      short_description = v_short_desc,
      description = v_desc,
      ingredients = v_ingredients,
      allergens = v_allergens,
      usage_instructions = v_usage,
      nutrition = v_nutrition,
      stock_geneva = v_stock_gen,
      stock_portugal = v_stock_pt,
      deleted_at = CASE WHEN v_status = 'published' THEN NULL ELSE deleted_at END,
      updated_at = v_now
    WHERE id = v_prod_id;
  ELSE
    INSERT INTO products (
      id, woo_id, sku, normalized_name, name, slug, type, status, main_location,
      brand, base_price, compare_at_price, short_description, description,
      images, is_featured, created_at, updated_at, gtin13, nutrition,
      ingredients, allergens, usage_instructions, stock_geneva, stock_portugal
    ) VALUES (
      v_prod_id, COALESCE(v_woo_id, REGEXP_REPLACE(COALESCE(v_raw_id, ''), '^prod-', '')),
      v_sku, LOWER(TRIM(v_name)), v_name, v_slug,
      CASE WHEN v_variants IS NOT NULL AND jsonb_array_length(v_variants) > 1 THEN 'variable' ELSE 'simple' END,
      v_status, v_main_location, v_brand, v_base_price, v_compare_price,
      v_short_desc, v_desc, v_images, false, v_now, v_now, v_gtin13,
      v_nutrition, v_ingredients, v_allergens, v_usage, v_stock_gen, v_stock_pt
    );
  END IF;

  -- A2. Sync category associations when supplied
  IF (v_cat_slugs IS NOT NULL AND jsonb_typeof(v_cat_slugs) = 'array' AND jsonb_array_length(v_cat_slugs) > 0)
     OR v_cat_slug IS NOT NULL THEN
    INSERT INTO product_categories (product_id, category_id)
    SELECT DISTINCT v_prod_id, c.id
    FROM categories c
    WHERE c.slug = v_cat_slug
       OR (v_cat_slugs IS NOT NULL AND c.slug IN (SELECT jsonb_array_elements_text(v_cat_slugs)))
    ON CONFLICT DO NOTHING;
  END IF;

  -- B. Upsert parent rows in `product_stock`
  INSERT INTO product_stock (id, product_id, variant_id, origin_id, quantity, is_active, updated_at)
  VALUES (gen_random_uuid(), v_prod_id, NULL, 'GENEVA', v_stock_gen, v_stock_gen > 0 OR v_main_location <> 'PORTUGAL', v_now)
  ON CONFLICT (product_id, variant_id, origin_id)
  DO UPDATE SET quantity = EXCLUDED.quantity, is_active = EXCLUDED.is_active, updated_at = v_now;

  INSERT INTO product_stock (id, product_id, variant_id, origin_id, quantity, is_active, updated_at)
  VALUES (gen_random_uuid(), v_prod_id, NULL, 'PORTUGAL', v_stock_pt, v_stock_pt > 0 OR v_main_location <> 'GENEVA', v_now)
  ON CONFLICT (product_id, variant_id, origin_id)
  DO UPDATE SET quantity = EXCLUDED.quantity, is_active = EXCLUDED.is_active, updated_at = v_now;

  -- C. Upsert variants if provided
  IF v_variants IS NOT NULL AND jsonb_array_length(v_variants) > 0 THEN
    FOR v_elem IN SELECT * FROM jsonb_array_elements(v_variants)
    LOOP
      v_var_raw_id := v_elem->>'id';
      v_var_sku := COALESCE(NULLIF(TRIM(v_elem->>'sku'), ''), 'NF-' || SUBSTRING(gen_random_uuid()::TEXT, 1, 8));
      v_var_flavor := COALESCE(NULLIF(TRIM(v_elem->>'flavor'), ''), NULLIF(TRIM(v_elem->>'attribute_value'), ''), 'Standard');
      v_var_format := COALESCE(NULLIF(TRIM(v_elem->>'format'), ''), NULLIF(TRIM(v_elem->>'weight_label'), ''), '1 unité');
      v_var_price := COALESCE((v_elem->>'price')::NUMERIC, (v_elem->>'priceChf')::NUMERIC, v_base_price);
      v_var_compare := (v_elem->>'compare_at_price')::NUMERIC;
      v_var_img := COALESCE(v_elem->>'image', v_elem->>'image_url');
      v_var_gen := COALESCE((v_elem->>'stock_geneva')::INT, 0);
      v_var_pt := COALESCE((v_elem->>'stock_portugal')::INT, 0);
      v_var_gtin := v_elem->>'gtin13';

      v_var_id := NULL;
      IF v_var_raw_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
        SELECT id INTO v_var_id FROM product_variants WHERE id = v_var_raw_id::UUID AND product_id = v_prod_id;
      END IF;

      IF v_var_id IS NULL THEN
        SELECT id INTO v_var_id FROM product_variants 
        WHERE product_id = v_prod_id
          AND (
            (NULLIF(sku, '') IS NOT NULL AND sku = v_var_sku)
            OR (
              attribute_value = v_var_flavor
              AND LOWER(COALESCE(NULLIF(TRIM(format), ''), '')) = LOWER(COALESCE(NULLIF(TRIM(v_var_format), ''), ''))
            )
          )
        LIMIT 1;
      END IF;

      WHILE EXISTS (
        SELECT 1 FROM product_variants 
        WHERE sku = v_var_sku AND (v_var_id IS NULL OR id <> v_var_id)
      ) LOOP
        v_var_sku := v_var_sku || '-' || SUBSTRING(gen_random_uuid()::TEXT, 1, 4);
      END LOOP;

      IF v_var_id IS NOT NULL THEN
        UPDATE product_variants
        SET 
          sku = v_var_sku,
          attribute_name = 'saveur',
          attribute_value = v_var_flavor,
          format = v_var_format,
          price = v_var_price,
          compare_at_price = v_var_compare,
          image_url = v_var_img,
          stock_geneva = v_var_gen,
          stock_portugal = v_var_pt,
          gtin13 = v_var_gtin,
          updated_at = v_now
        WHERE id = v_var_id;
      ELSE
        v_var_id := gen_random_uuid();
        INSERT INTO product_variants (
          id, product_id, sku, attribute_name, attribute_value, format, price,
          compare_at_price, image_url, stock_geneva, stock_portugal,
          created_at, updated_at, gtin13
        ) VALUES (
          v_var_id, v_prod_id, v_var_sku, 'saveur', v_var_flavor, v_var_format, v_var_price,
          v_var_compare, v_var_img, v_var_gen, v_var_pt,
          v_now, v_now, v_var_gtin
        );
      END IF;

      v_kept_var_ids := ARRAY_APPEND(v_kept_var_ids, v_var_id);

      INSERT INTO product_stock (id, product_id, variant_id, origin_id, quantity, is_active, updated_at)
      VALUES (gen_random_uuid(), v_prod_id, v_var_id, 'GENEVA', v_var_gen, v_var_gen > 0 OR v_main_location <> 'PORTUGAL', v_now)
      ON CONFLICT (product_id, variant_id, origin_id)
      DO UPDATE SET quantity = EXCLUDED.quantity, is_active = EXCLUDED.is_active, updated_at = v_now;

      INSERT INTO product_stock (id, product_id, variant_id, origin_id, quantity, is_active, updated_at)
      VALUES (gen_random_uuid(), v_prod_id, v_var_id, 'PORTUGAL', v_var_pt, v_var_pt > 0 OR v_main_location <> 'GENEVA', v_now)
      ON CONFLICT (product_id, variant_id, origin_id)
      DO UPDATE SET quantity = EXCLUDED.quantity, is_active = EXCLUDED.is_active, updated_at = v_now;
    END LOOP;

    IF array_length(v_kept_var_ids, 1) > 0 THEN
      DELETE FROM product_stock 
      WHERE product_id = v_prod_id AND variant_id IS NOT NULL AND NOT (variant_id = ANY(v_kept_var_ids));

      DELETE FROM product_variants 
      WHERE product_id = v_prod_id AND NOT (id = ANY(v_kept_var_ids));
    END IF;
  END IF;

  BEGIN
    INSERT INTO product_audit_log (id, product_id, user_id, action, old_values, new_values, created_at)
    VALUES (
      gen_random_uuid(),
      v_prod_id,
      v_user,
      CASE WHEN v_existing_id IS NOT NULL THEN 'admin_update_product' ELSE 'admin_create_product' END,
      v_old_values,
      payload,
      v_now
    );
  EXCEPTION WHEN OTHERS THEN
    -- Audit log failure should not abort the save
  END;

  RETURN jsonb_build_object(
    'success', true,
    'id', v_prod_id,
    'slug', v_slug,
    'status', v_status
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.save_inventory_product(payload jsonb, mode text, actor text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
    DECLARE
      p public.products%ROWTYPE;
      v public.product_variants%ROWTYPE;
      merged jsonb;
      variants jsonb := '[]'::jsonb;
      patch jsonb;
      elem jsonb;
      result jsonb;
      origin text;
      field text;
      old_stock jsonb;
      is_variable boolean;
    BEGIN
      IF mode NOT IN ('full','patch') OR NULLIF(actor,'') IS NULL THEN
        RAISE EXCEPTION 'Invalid inventory command' USING ERRCODE='22023';
      END IF;
      PERFORM set_config('nutrifitness.actor',actor,true);
      PERFORM set_config('nutrifitness.source','admin_' || mode,true);
      SELECT * INTO p FROM public.products WHERE id::text=payload->>'id'
        OR woo_id=regexp_replace(payload->>'id','^prod-','') OR slug=payload->>'id' OR sku=payload->>'id'
        ORDER BY (id::text=payload->>'id') DESC LIMIT 1 FOR UPDATE;
      IF p.id IS NULL AND mode='patch' THEN RAISE EXCEPTION 'Produit introuvable' USING ERRCODE='P0002'; END IF;
      IF p.id IS NOT NULL THEN
        IF mode='patch' AND payload ? 'expected_updated_at' AND payload->>'expected_updated_at' IS NOT NULL THEN
          IF date_trunc('second', (payload->>'expected_updated_at')::timestamptz) IS DISTINCT FROM date_trunc('second', p.updated_at) THEN
            RAISE EXCEPTION 'Ce produit a été modifié. Rechargez-le avant d’enregistrer.' USING ERRCODE='40001';
          END IF;
        END IF;
        SELECT COALESCE(jsonb_agg(to_jsonb(s)), '[]'::jsonb) INTO old_stock FROM public.product_stock s WHERE product_id=p.id;
        SELECT EXISTS(SELECT 1 FROM public.product_variants WHERE product_id=p.id) INTO is_variable;
        IF mode='patch' AND is_variable AND (payload ? 'stock_geneva' OR payload ? 'stock_portugal') THEN
          RAISE EXCEPTION 'Modifiez le stock de chaque variante, pas le total du produit.' USING ERRCODE='22023';
        END IF;
        merged := to_jsonb(p) || payload || jsonb_build_object('id',p.id);
        FOR v IN SELECT * FROM public.product_variants WHERE product_id=p.id ORDER BY id LOOP
          IF mode='patch' AND payload->>'delete_variant_id'=v.id::text THEN CONTINUE; END IF;
          IF mode='full' AND payload ? 'variants' THEN
            SELECT value INTO patch FROM jsonb_array_elements(payload->'variants')
              WHERE value->>'id'=v.id::text
                 OR (NULLIF(value->>'sku','') IS NOT NULL AND value->>'sku'=v.sku)
                 OR (
                   value->>'flavor'=v.attribute_value
                   AND LOWER(COALESCE(NULLIF(TRIM(value->>'format'),''),''))=LOWER(COALESCE(NULLIF(TRIM(v.format),''),''))
                 )
              LIMIT 1;
            IF patch IS NULL THEN CONTINUE; END IF;
          ELSE
            SELECT value INTO patch FROM jsonb_array_elements(COALESCE(payload->'variants','[]'::jsonb))
              WHERE value->>'id'=v.id::text LIMIT 1;
          END IF;
          elem := to_jsonb(v) || jsonb_build_object('flavor',v.attribute_value,'format',v.format,'image',v.image_url) || COALESCE(patch,'{}'::jsonb);
          variants := variants || jsonb_build_array(elem);
        END LOOP;
        IF mode='patch' THEN
          FOR elem IN SELECT value FROM jsonb_array_elements(COALESCE(payload->'variants','[]'::jsonb)) LOOP
            IF NOT EXISTS(SELECT 1 FROM public.product_variants WHERE id::text=elem->>'id' AND product_id=p.id) THEN
              RAISE EXCEPTION 'Variante introuvable pour ce produit.' USING ERRCODE='22023';
            END IF;
          END LOOP;
          IF payload ? 'delete_variant_id' AND NOT EXISTS(SELECT 1 FROM public.product_variants WHERE id::text=payload->>'delete_variant_id' AND product_id=p.id) THEN
            RAISE EXCEPTION 'Variante introuvable pour ce produit.' USING ERRCODE='22023';
          END IF;
          IF payload ? 'add_variant' THEN variants := variants || jsonb_build_array(payload->'add_variant'); END IF;
        ELSE
          FOR elem IN SELECT value FROM jsonb_array_elements(COALESCE(payload->'variants','[]'::jsonb)) LOOP
            IF NOT EXISTS(SELECT 1 FROM public.product_variants WHERE product_id=p.id AND
              (
                id::text=elem->>'id'
                OR (NULLIF(elem->>'sku','') IS NOT NULL AND sku=elem->>'sku')
                OR (
                  attribute_value=elem->>'flavor'
                  AND LOWER(COALESCE(NULLIF(TRIM(format),''),''))=LOWER(COALESCE(NULLIF(TRIM(elem->>'format'),''),''))
                )
              )) THEN
              IF EXISTS(SELECT 1 FROM public.product_variants WHERE id::text=elem->>'id' AND product_id<>p.id) THEN
                RAISE EXCEPTION 'Variante appartenant à un autre produit.' USING ERRCODE='22023';
              END IF;
              variants := variants || jsonb_build_array(elem);
            END IF;
          END LOOP;
        END IF;
        merged := merged || jsonb_build_object('variants',variants);
        IF mode='full' AND payload ? 'variants' AND jsonb_array_length(payload->'variants')=0 AND is_variable THEN
          RAISE EXCEPTION 'Supprimez les variantes explicitement avant de convertir le produit.' USING ERRCODE='22023';
        END IF;
      ELSE
        merged := payload;
      END IF;
      FOR elem IN SELECT value FROM jsonb_array_elements(COALESCE(merged->'variants','[]'::jsonb)) UNION ALL SELECT merged LOOP
        FOREACH field IN ARRAY ARRAY['stock_geneva','stock_portugal'] LOOP
          IF elem ? field AND (jsonb_typeof(elem->field)<>'number' OR (elem->>field)::numeric<0 OR
              (elem->>field)::numeric<>trunc((elem->>field)::numeric)) THEN
            RAISE EXCEPTION 'La quantité doit être un entier positif ou zéro.' USING ERRCODE='22023';
          END IF;
        END LOOP;
      END LOOP;
      result := public.save_admin_product_full_legacy(merged || jsonb_build_object('user',actor));
      IF p.id IS NOT NULL THEN
        UPDATE public.product_stock s SET is_active=(old.value->>'is_active')::boolean
        FROM jsonb_array_elements(old_stock) old(value)
        WHERE s.product_id=p.id AND s.variant_id IS NOT DISTINCT FROM (old.value->>'variant_id')::uuid
          AND s.origin_id=old.value->>'origin_id' AND s.is_active IS DISTINCT FROM (old.value->>'is_active')::boolean;
        FOREACH origin IN ARRAY ARRAY['GENEVA','PORTUGAL'] LOOP
          field := CASE WHEN origin='GENEVA' THEN 'is_geneva_active' ELSE 'is_portugal_active' END;
          IF payload ? field OR payload->>'toggle_location'=origin THEN
            UPDATE public.product_stock s SET is_active=CASE WHEN payload ? field THEN (payload->>field)::boolean
              ELSE NOT COALESCE((SELECT (x->>'is_active')::boolean FROM jsonb_array_elements(old_stock) x
                WHERE x->>'origin_id'=origin AND x->>'variant_id' IS NULL LIMIT 1),true) END
            WHERE s.product_id=p.id AND s.origin_id=origin;
          END IF;
        END LOOP;
        IF mode='patch' AND payload ? 'delete_variant_id' THEN
          DELETE FROM public.product_stock WHERE product_id=p.id AND variant_id::text=payload->>'delete_variant_id';
          DELETE FROM public.product_variants WHERE product_id=p.id AND id::text=payload->>'delete_variant_id';
        END IF;
      END IF;
      UPDATE public.products SET updated_at=clock_timestamp() WHERE id=(result->>'id')::uuid RETURNING updated_at INTO p.updated_at;
      RETURN result || jsonb_build_object('updated_at',p.updated_at);
    END $function$;

COMMIT;
