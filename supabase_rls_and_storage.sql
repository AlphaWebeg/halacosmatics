-- ============================================================
-- Hala Cosmetics — Supabase RLS, RPCs & Storage Setup
-- Run AFTER supabase_setup.sql in Supabase Dashboard > SQL Editor
--
-- IMPORTANT SECURITY STEP:
--   1. Go to Authentication > Providers > Email > enable Email.
--   2. Go to Authentication > Sign In / Providers > DISABLE "Allow new users to sign up"
--      (so only admin users you create manually in Authentication > Users can log in).
--   3. Create Hala's admin user in Authentication > Users > Add user (with email & password).
-- ============================================================

-- 1. Enable RLS on all tables
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

-- 2. Drop existing policies if re-running
DROP POLICY IF EXISTS "public_read_active_products" ON products;
DROP POLICY IF EXISTS "admin_manage_products" ON products;
DROP POLICY IF EXISTS "public_read_active_reviews" ON reviews;
DROP POLICY IF EXISTS "admin_manage_reviews" ON reviews;
DROP POLICY IF EXISTS "public_read_public_settings" ON settings;
DROP POLICY IF EXISTS "admin_manage_settings" ON settings;
DROP POLICY IF EXISTS "admin_manage_orders" ON orders;

-- 3. Products policies
CREATE POLICY "public_read_active_products"
  ON products FOR SELECT
  TO anon, authenticated
  USING (active = 1 OR auth.role() = 'authenticated');

CREATE POLICY "admin_manage_products"
  ON products FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 4. Reviews policies
CREATE POLICY "public_read_active_reviews"
  ON reviews FOR SELECT
  TO anon, authenticated
  USING (active = 1 OR auth.role() = 'authenticated');

CREATE POLICY "admin_manage_reviews"
  ON reviews FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 5. Settings policies (hide private keys like telegram from anon)
CREATE POLICY "public_read_public_settings"
  ON settings FOR SELECT
  TO anon, authenticated
  USING (key IN ('brand', 'contact', 'commerce', 'shipping', 'announcement') OR auth.role() = 'authenticated');

CREATE POLICY "admin_manage_settings"
  ON settings FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 6. Orders policies (only authenticated admins can list/read/modify directly)
CREATE POLICY "admin_manage_orders"
  ON orders FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 7. Remove unused legacy custom auth access (admins/sessions stay locked)
-- No policies on admins or sessions = completely denied to anon & authenticated clients.

-- ============================================================
-- 8. Storage bucket for admin image/video uploads
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-media', 'product-media', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "public_read_product_media" ON storage.objects;
DROP POLICY IF EXISTS "admin_upload_product_media" ON storage.objects;
DROP POLICY IF EXISTS "admin_delete_product_media" ON storage.objects;

CREATE POLICY "public_read_product_media"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'product-media');

CREATE POLICY "admin_upload_product_media"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'product-media');

CREATE POLICY "admin_delete_product_media"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'product-media');

-- ============================================================
-- 9. Secure RPC: place_order (computes authoritative prices in Postgres)
-- ============================================================
CREATE OR REPLACE FUNCTION place_order(
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_governorate TEXT,
  p_city TEXT,
  p_address TEXT,
  p_notes TEXT,
  p_payment_method TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT := left(btrim(coalesce(p_customer_name, '')), 100);
  v_phone TEXT := regexp_replace(btrim(coalesce(p_customer_phone, '')), '[\s\-()]', '', 'g');
  v_gov TEXT := left(btrim(coalesce(p_governorate, '')), 80);
  v_city TEXT := left(btrim(coalesce(p_city, '')), 80);
  v_address TEXT := left(btrim(coalesce(p_address, '')), 400);
  v_notes TEXT := left(btrim(coalesce(p_notes, '')), 500);
  v_payment TEXT := CASE WHEN p_payment_method = 'vodafone_cash' THEN 'vodafone_cash' ELSE 'cod' END;
  v_shipping_json JSONB;
  v_commerce_json JSONB;
  v_gov_fee INTEGER := NULL;
  v_free_threshold INTEGER := 1200;
  v_item JSONB;
  v_prod public.products%ROWTYPE;
  v_variants JSONB;
  v_images JSONB;
  v_variant JSONB;
  v_unit INTEGER;
  v_qty INTEGER;
  v_label TEXT;
  v_subtotal INTEGER := 0;
  v_shipping INTEGER := 0;
  v_total INTEGER := 0;
  v_items_out JSONB := '[]'::jsonb;
  v_status TEXT;
  v_order public.orders%ROWTYPE;
  v_code TEXT;
  v_now TEXT := to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
BEGIN
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'من فضلك اكتبي اسمك بالكامل';
  END IF;
  IF v_phone !~ '^(\+?20|0)?1[0125][0-9]{8}$' THEN
    RAISE EXCEPTION 'رقم الموبايل غير صحيح (مثال: 01012345678)';
  END IF;
  IF char_length(v_address) < 5 THEN
    RAISE EXCEPTION 'اكتبي العنوان بالتفصيل';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'السلة فارغة';
  END IF;

  -- Shipping fee lookup from settings (supports array or numeric-keyed object)
  SELECT value_json::jsonb INTO v_shipping_json FROM public.settings WHERE key = 'shipping';
  IF v_shipping_json IS NOT NULL THEN
    IF jsonb_typeof(v_shipping_json) = 'array' THEN
      SELECT (elem->>'fee')::integer INTO v_gov_fee
      FROM jsonb_array_elements(v_shipping_json) AS elem
      WHERE elem->>'name_ar' = v_gov OR elem->>'name_en' = v_gov
      LIMIT 1;
    ELSIF jsonb_typeof(v_shipping_json) = 'object' THEN
      SELECT (kv.value->>'fee')::integer INTO v_gov_fee
      FROM jsonb_each(v_shipping_json) AS kv
      WHERE kv.value->>'name_ar' = v_gov OR kv.value->>'name_en' = v_gov
      LIMIT 1;
    END IF;
  END IF;
  IF v_gov_fee IS NULL THEN
    RAISE EXCEPTION 'اختاري المحافظة من القائمة';
  END IF;

  SELECT value_json::jsonb INTO v_commerce_json FROM public.settings WHERE key = 'commerce';
  IF v_commerce_json IS NOT NULL AND (v_commerce_json->>'free_shipping_threshold') IS NOT NULL THEN
    v_free_threshold := GREATEST((v_commerce_json->>'free_shipping_threshold')::integer, 0);
  END IF;

  -- Build authoritative items
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LIMIT 30 LOOP
    SELECT * INTO v_prod
    FROM public.products
    WHERE id = (v_item->>'product_id')::integer AND active = 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'أحد المنتجات لم يعد متاحاً';
    END IF;

    v_qty := LEAST(GREATEST(coalesce((v_item->>'qty')::integer, 1), 1), 20);
    v_variants := coalesce(v_prod.variants_json::jsonb, '[]'::jsonb);
    v_images := coalesce(v_prod.images_json::jsonb, '[]'::jsonb);
    v_variant := NULL;

    SELECT elem INTO v_variant
    FROM jsonb_array_elements(v_variants) AS elem
    WHERE elem->>'label_ar' = v_item->>'variant_label'
       OR elem->>'label_en' = v_item->>'variant_label'
    LIMIT 1;

    IF v_variant IS NULL AND jsonb_array_length(v_variants) > 0 THEN
      v_variant := v_variants->0;
    END IF;

    v_unit := coalesce((v_variant->>'price')::integer, v_prod.price);
    v_label := coalesce(v_variant->>'label_ar', '');

    v_subtotal := v_subtotal + (v_unit * v_qty);
    v_items_out := v_items_out || jsonb_build_array(jsonb_build_object(
      'product_id', v_prod.id,
      'slug', v_prod.slug,
      'name_ar', v_prod.name_ar,
      'name_en', v_prod.name_en,
      'image', coalesce(v_images->>0, ''),
      'variant_label', v_label,
      'qty', v_qty,
      'unit_price', v_unit,
      'line_total', v_unit * v_qty
    ));
  END LOOP;

  v_shipping := CASE WHEN v_subtotal >= v_free_threshold THEN 0 ELSE v_gov_fee END;
  v_total := v_subtotal + v_shipping;
  v_status := CASE WHEN v_payment = 'vodafone_cash' THEN 'awaiting_transfer' ELSE 'confirmed' END;

  INSERT INTO public.orders (
    customer_name, customer_phone, governorate, city, address, notes,
    items_json, subtotal, shipping, total, payment_method, status,
    wallet_note, created_at, updated_at
  ) VALUES (
    v_name, v_phone, v_gov, v_city, v_address, v_notes,
    v_items_out::text, v_subtotal, v_shipping, v_total, v_payment, v_status,
    '', v_now, v_now
  )
  RETURNING * INTO v_order;

  v_code := (1000 + v_order.id)::text;
  UPDATE public.orders SET wallet_note = 'أوردر ' || v_code WHERE id = v_order.id;

  RETURN jsonb_build_object(
    'id', v_order.id,
    'code', v_code,
    'customer_name', v_order.customer_name,
    'customer_phone', v_order.customer_phone,
    'governorate', v_order.governorate,
    'city', v_order.city,
    'address', v_order.address,
    'notes', v_order.notes,
    'items', v_items_out,
    'subtotal', v_order.subtotal,
    'shipping', v_order.shipping,
    'total', v_order.total,
    'payment_method', v_order.payment_method,
    'status', v_order.status,
    'wallet_note', 'أوردر ' || v_code,
    'created_at', v_order.created_at,
    'updated_at', v_order.updated_at
  );
END;
$$;

-- ============================================================
-- 10. Secure RPC: lookup_order (requires matching phone)
-- ============================================================
CREATE OR REPLACE FUNCTION lookup_order(p_code TEXT, p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id INTEGER := (NULLIF(regexp_replace(coalesce(p_code, ''), '\D', '', 'g'), ''))::integer - 1000;
  v_phone TEXT := regexp_replace(btrim(coalesce(p_phone, '')), '[\s\-()]', '', 'g');
  v_order public.orders%ROWTYPE;
BEGIN
  IF v_id IS NULL OR v_id <= 0 THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_order FROM public.orders WHERE id = v_id AND customer_phone = v_phone;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object(
    'id', v_order.id,
    'code', (1000 + v_order.id)::text,
    'customer_name', v_order.customer_name,
    'customer_phone', v_order.customer_phone,
    'governorate', v_order.governorate,
    'city', v_order.city,
    'address', v_order.address,
    'notes', v_order.notes,
    'items', coalesce(v_order.items_json::jsonb, '[]'::jsonb),
    'subtotal', v_order.subtotal,
    'shipping', v_order.shipping,
    'total', v_order.total,
    'payment_method', v_order.payment_method,
    'status', v_order.status,
    'wallet_note', v_order.wallet_note,
    'created_at', v_order.created_at,
    'updated_at', v_order.updated_at
  );
END;
$$;

-- ============================================================
-- 11. Secure RPC: report_vodafone_transfer
-- ============================================================
CREATE OR REPLACE FUNCTION report_vodafone_transfer(p_code TEXT, p_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id INTEGER := (NULLIF(regexp_replace(coalesce(p_code, ''), '\D', '', 'g'), ''))::integer - 1000;
  v_phone TEXT := regexp_replace(btrim(coalesce(p_phone, '')), '[\s\-()]', '', 'g');
  v_order public.orders%ROWTYPE;
  v_now TEXT := to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = v_id AND customer_phone = v_phone;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'الأوردر غير موجود';
  END IF;
  IF v_order.payment_method <> 'vodafone_cash' THEN
    RAISE EXCEPTION 'طريقة الدفع ليست فودافون كاش';
  END IF;
  IF v_order.status = 'cancelled' THEN
    RAISE EXCEPTION 'انتهت صلاحية الأوردر، اعملي أوردر جديد';
  END IF;
  IF v_order.status = 'awaiting_transfer' THEN
    UPDATE orders
    SET status = 'verification_pending', transfer_reported_at = v_now, updated_at = v_now
    WHERE id = v_id
    RETURNING * INTO v_order;
  END IF;
  RETURN jsonb_build_object(
    'id', v_order.id,
    'code', (1000 + v_order.id)::text,
    'customer_name', v_order.customer_name,
    'customer_phone', v_order.customer_phone,
    'governorate', v_order.governorate,
    'city', v_order.city,
    'address', v_order.address,
    'notes', v_order.notes,
    'items', coalesce(v_order.items_json::jsonb, '[]'::jsonb),
    'subtotal', v_order.subtotal,
    'shipping', v_order.shipping,
    'total', v_order.total,
    'payment_method', v_order.payment_method,
    'status', v_order.status,
    'wallet_note', v_order.wallet_note,
    'created_at', v_order.created_at,
    'updated_at', v_order.updated_at
  );
END;
$$;

GRANT EXECUTE ON FUNCTION place_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION lookup_order(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION report_vodafone_transfer(TEXT, TEXT) TO anon, authenticated;

-- Force PostgREST API schema cache refresh immediately
NOTIFY pgrst, 'reload schema';
