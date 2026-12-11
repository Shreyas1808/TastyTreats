-- Tasty Treats - Mythri's Home Kitchen
-- Migration 002: Row Level Security Policies, Privilege Restrictions, and Secure RPCs

-- ---------------------------------------------------------------------------
-- Helper: verify admin role (SECURITY DEFINER avoids RLS recursion)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin(check_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = check_user_id
      AND ur.role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- Enable Row Level Security on every table
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customized_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- Strict SQL Privileges (defense-in-depth alongside RLS)
-- ---------------------------------------------------------------------------
REVOKE ALL ON public.categories FROM anon, authenticated;
GRANT SELECT ON public.categories TO anon, authenticated;

REVOKE ALL ON public.products FROM anon, authenticated;
GRANT SELECT ON public.products TO anon, authenticated;

REVOKE ALL ON public.price_history FROM anon, authenticated;
GRANT SELECT ON public.price_history TO authenticated;

REVOKE ALL ON public.user_roles FROM anon, authenticated;
GRANT SELECT ON public.user_roles TO authenticated;

REVOKE ALL ON public.orders FROM anon, authenticated;
GRANT SELECT ON public.orders TO authenticated;

REVOKE ALL ON public.order_items FROM anon, authenticated;
GRANT SELECT ON public.order_items TO authenticated;

REVOKE ALL ON public.order_status_history FROM anon, authenticated;
GRANT SELECT ON public.order_status_history TO authenticated;

REVOKE ALL ON public.business_settings FROM anon, authenticated;
GRANT SELECT ON public.business_settings TO anon, authenticated;
GRANT UPDATE ON public.business_settings TO authenticated;

REVOKE ALL ON public.profiles FROM anon, authenticated;
GRANT SELECT, UPDATE (full_name, phone) ON public.profiles TO authenticated;

REVOKE ALL ON public.cart_items FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cart_items TO authenticated;

REVOKE ALL ON public.customized_enquiries FROM anon, authenticated;
GRANT SELECT, INSERT ON public.customized_enquiries TO authenticated;

-- ---------------------------------------------------------------------------
-- RLS Policies
-- ---------------------------------------------------------------------------

-- profiles
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_admin(auth.uid()));

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- user_roles (read own roles or admin reads all; no client writes allowed)
CREATE POLICY "user_roles_select_own_or_admin"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

-- categories (public read of active categories, admin read all)
CREATE POLICY "categories_public_read"
  ON public.categories FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin(auth.uid()));

-- products (public read; NO direct insert/update/delete policies exist)
CREATE POLICY "products_public_read"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (true);

-- price_history (admin read only)
CREATE POLICY "price_history_admin_read"
  ON public.price_history FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- cart_items (customer owns their own cart)
CREATE POLICY "cart_items_select_own"
  ON public.cart_items FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "cart_items_insert_own"
  ON public.cart_items FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "cart_items_update_own"
  ON public.cart_items FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "cart_items_delete_own"
  ON public.cart_items FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- orders (customers see only their own; admins see all; mutations via RPC only)
CREATE POLICY "orders_select_own_or_admin"
  ON public.orders FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

-- order_items (customers see items of their own orders; admins see all)
CREATE POLICY "order_items_select_own_or_admin"
  ON public.order_items FOR SELECT
  TO authenticated
  USING (
    public.is_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND o.user_id = auth.uid()
    )
  );

-- order_status_history
CREATE POLICY "order_status_history_select_own_or_admin"
  ON public.order_status_history FOR SELECT
  TO authenticated
  USING (
    public.is_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_status_history.order_id
        AND o.user_id = auth.uid()
    )
  );

-- customized_enquiries
CREATE POLICY "enquiries_select_own_or_admin"
  ON public.customized_enquiries FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

CREATE POLICY "enquiries_insert_own"
  ON public.customized_enquiries FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() AND enquiry_status = 'New');

-- business_settings
CREATE POLICY "business_settings_public_read"
  ON public.business_settings FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "business_settings_admin_update"
  ON public.business_settings FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------------
-- RPC 1: admin_update_product_price
-- Strictly updates ONLY products.price and logs price_history.
-- Enforces admin authorization at database level.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_update_product_price(
  p_product_id uuid,
  p_new_price numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid;
  v_old_price numeric(10, 2);
  v_product_name text;
  v_rounded_price numeric(10, 2);
BEGIN
  v_admin_id := auth.uid();
  IF v_admin_id IS NULL OR NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Unauthorized: admin access required' USING ERRCODE = '42501';
  END IF;

  IF p_new_price IS NULL OR p_new_price <= 0 OR p_new_price > 100000 THEN
    RAISE EXCEPTION 'Invalid price: must be between 1 and 100000 INR' USING ERRCODE = '22023';
  END IF;

  v_rounded_price := round(p_new_price::numeric, 2);

  SELECT price, name INTO v_old_price, v_product_name
  FROM public.products
  WHERE id = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_old_price = v_rounded_price THEN
    RETURN jsonb_build_object(
      'product_id', p_product_id,
      'product_name', v_product_name,
      'old_price', v_old_price,
      'new_price', v_rounded_price,
      'changed', false
    );
  END IF;

  UPDATE public.products
  SET price = v_rounded_price,
      updated_at = now()
  WHERE id = p_product_id;

  INSERT INTO public.price_history (product_id, old_price, new_price, updated_by)
  VALUES (p_product_id, v_old_price, v_rounded_price, v_admin_id);

  RETURN jsonb_build_object(
    'product_id', p_product_id,
    'product_name', v_product_name,
    'old_price', v_old_price,
    'new_price', v_rounded_price,
    'changed', true
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_product_price(uuid, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_product_price(uuid, numeric) TO authenticated;

-- ---------------------------------------------------------------------------
-- RPC 2: create_order
-- Transactional, server-validated order creation using DB prices & IST rules.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_order(
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_fulfillment_type text,
  p_pickup_date date,
  p_pickup_time_slot text,
  p_delivery_address text DEFAULT NULL,
  p_latitude double precision DEFAULT NULL,
  p_longitude double precision DEFAULT NULL,
  p_customer_notes text DEFAULT NULL,
  p_items jsonb DEFAULT '[]'::jsonb,
  p_idempotency_key text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_settings public.business_settings%ROWTYPE;
  v_existing_order public.orders%ROWTYPE;
  v_ist_now timestamp;
  v_ist_today date;
  v_ist_dow integer;
  v_pickup_dow integer;
  v_slot_valid boolean := false;
  v_slot_elem jsonb;
  v_slot_label text;
  v_day_key text;
  v_day_open boolean;
  v_item jsonb;
  v_product public.products%ROWTYPE;
  v_qty integer;
  v_line_total numeric(10, 2);
  v_subtotal numeric(10, 2) := 0;
  v_order_id uuid;
  v_order_number text;
  v_item_count integer := 0;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to place an order' USING ERRCODE = '42501';
  END IF;

  -- Idempotency check to prevent duplicate submissions
  IF p_idempotency_key IS NOT NULL AND length(trim(p_idempotency_key)) > 0 THEN
    SELECT * INTO v_existing_order
    FROM public.orders
    WHERE idempotency_key = trim(p_idempotency_key)
      AND user_id = v_user_id;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'order_id', v_existing_order.id,
        'order_number', v_existing_order.order_number,
        'total_amount', v_existing_order.total_amount,
        'payment_status', v_existing_order.payment_status,
        'order_status', v_existing_order.order_status,
        'deduplicated', true
      );
    END IF;
  END IF;

  -- Basic field validation
  IF p_customer_name IS NULL OR length(trim(p_customer_name)) < 2 THEN
    RAISE EXCEPTION 'Valid customer name is required' USING ERRCODE = '22023';
  END IF;
  IF p_customer_phone IS NULL OR length(regexp_replace(p_customer_phone, '[^0-9]', '', 'g')) < 10 THEN
    RAISE EXCEPTION 'Valid 10-digit contact number is required' USING ERRCODE = '22023';
  END IF;
  IF p_customer_email IS NULL OR position('@' IN p_customer_email) < 2 THEN
    RAISE EXCEPTION 'Valid email address is required' USING ERRCODE = '22023';
  END IF;
  IF p_fulfillment_type NOT IN ('pickup', 'delivery') THEN
    RAISE EXCEPTION 'Invalid fulfillment type' USING ERRCODE = '22023';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cart cannot be empty' USING ERRCODE = '22023';
  END IF;

  -- Load business settings
  SELECT * INTO v_settings
  FROM public.business_settings
  WHERE singleton_key = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Business settings are not configured' USING ERRCODE = 'P0002';
  END IF;

  -- Current time in Asia/Kolkata
  v_ist_now := now() AT TIME ZONE 'Asia/Kolkata';
  v_ist_today := v_ist_now::date;
  v_ist_dow := EXTRACT(DOW FROM v_ist_now)::integer;

  -- Validate fulfillment mode
  IF p_fulfillment_type = 'delivery' THEN
    IF NOT v_settings.delivery_enabled THEN
      RAISE EXCEPTION 'Delivery is currently disabled. Please choose store pickup.' USING ERRCODE = '22023';
    END IF;
    IF p_delivery_address IS NULL OR length(trim(p_delivery_address)) < 5 THEN
      RAISE EXCEPTION 'Delivery address is required for delivery orders.' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF p_fulfillment_type = 'pickup' THEN
    IF p_pickup_date IS NULL THEN
      RAISE EXCEPTION 'Pickup date is required.' USING ERRCODE = '22023';
    END IF;
    IF p_pickup_date < v_ist_today THEN
      RAISE EXCEPTION 'Pickup date cannot be in the past.' USING ERRCODE = '22023';
    END IF;

    v_pickup_dow := EXTRACT(DOW FROM p_pickup_date)::integer;
    v_day_key := CASE v_pickup_dow
      WHEN 0 THEN 'sunday'
      WHEN 1 THEN 'monday'
      WHEN 2 THEN 'tuesday'
      WHEN 3 THEN 'wednesday'
      WHEN 4 THEN 'thursday'
      WHEN 5 THEN 'friday'
      WHEN 6 THEN 'saturday'
    END;

    v_day_open := COALESCE((v_settings.opening_hours -> v_day_key ->> 'is_open')::boolean, true);
    IF NOT v_day_open THEN
      RAISE EXCEPTION 'Bakery is closed on the selected pickup date.' USING ERRCODE = '22023';
    END IF;

    -- Must have configured pickup slots and selected slot must match an active configured slot
    IF v_settings.pickup_slots IS NULL OR jsonb_typeof(v_settings.pickup_slots) <> 'array' OR jsonb_array_length(v_settings.pickup_slots) = 0 THEN
      RAISE EXCEPTION 'Pickup time slots are not configured yet. Please check back shortly.' USING ERRCODE = '22023';
    END IF;

    IF p_pickup_time_slot IS NULL OR length(trim(p_pickup_time_slot)) = 0 THEN
      RAISE EXCEPTION 'Please select a valid pickup time slot.' USING ERRCODE = '22023';
    END IF;

    FOR v_slot_elem IN SELECT * FROM jsonb_array_elements(v_settings.pickup_slots)
    LOOP
      IF jsonb_typeof(v_slot_elem) = 'string' THEN
        v_slot_label := trim(both '"' FROM v_slot_elem::text);
        IF v_slot_label = trim(p_pickup_time_slot) AND length(v_slot_label) > 0 THEN
          v_slot_valid := true;
          EXIT;
        END IF;
      ELSIF jsonb_typeof(v_slot_elem) = 'object' THEN
        v_slot_label := trim(COALESCE(v_slot_elem ->> 'label', ''));
        IF v_slot_label = trim(p_pickup_time_slot)
           AND length(v_slot_label) > 0
           AND COALESCE((v_slot_elem ->> 'is_active')::boolean, true) THEN
          v_slot_valid := true;
          EXIT;
        END IF;
      END IF;
    END LOOP;

    IF NOT v_slot_valid THEN
      RAISE EXCEPTION 'Selected pickup time slot is unavailable or unconfigured.' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Generate readable unique order number: TT-YYYYMMDD-XXXX
  v_order_number := 'TT-' || to_char(v_ist_today, 'YYYYMMDD') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 5));

  -- Validate products and compute total strictly from database prices
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_item_count := v_item_count + 1;
    IF v_item_count > 50 THEN
      RAISE EXCEPTION 'Too many line items in one order.' USING ERRCODE = '22023';
    END IF;

    v_qty := (v_item ->> 'quantity')::integer;
    IF v_qty IS NULL OR v_qty <= 0 OR v_qty > 50 THEN
      RAISE EXCEPTION 'Each item quantity must be between 1 and 50.' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item ->> 'product_id')::uuid;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'One or more selected products do not exist.' USING ERRCODE = 'P0002';
    END IF;

    IF NOT v_product.is_available THEN
      RAISE EXCEPTION '% is currently unavailable.', v_product.name USING ERRCODE = '22023';
    END IF;

    -- Enforce special day-of-week availability (e.g., Sourdough Bread: Tuesday & Wednesday only in Asia/Kolkata)
    IF v_product.availability_days IS NOT NULL THEN
      IF NOT (v_ist_dow = ANY(v_product.availability_days)) THEN
        RAISE EXCEPTION '% is only available on designated days (Tuesday & Wednesday).', v_product.name USING ERRCODE = '22023';
      END IF;
      IF p_fulfillment_type = 'pickup' AND p_pickup_date IS NOT NULL THEN
        IF NOT (EXTRACT(DOW FROM p_pickup_date)::integer = ANY(v_product.availability_days)) THEN
          RAISE EXCEPTION '% can only be scheduled for pickup on Tuesday or Wednesday.', v_product.name USING ERRCODE = '22023';
        END IF;
      END IF;
    END IF;

    v_line_total := round(v_product.price * v_qty, 2);
    v_subtotal := v_subtotal + v_line_total;
  END LOOP;

  IF v_subtotal <= 0 THEN
    RAISE EXCEPTION 'Order total must be positive.' USING ERRCODE = '22023';
  END IF;

  -- Insert order
  INSERT INTO public.orders (
    order_number,
    idempotency_key,
    user_id,
    customer_name,
    customer_phone,
    customer_email,
    fulfillment_type,
    delivery_address,
    latitude,
    longitude,
    pickup_date,
    pickup_time_slot,
    subtotal,
    total_amount,
    payment_status,
    order_status,
    customer_notes
  )
  VALUES (
    v_order_number,
    NULLIF(trim(COALESCE(p_idempotency_key, '')), ''),
    v_user_id,
    trim(p_customer_name),
    trim(p_customer_phone),
    trim(p_customer_email),
    p_fulfillment_type,
    CASE WHEN p_fulfillment_type = 'delivery' THEN trim(p_delivery_address) ELSE NULL END,
    CASE WHEN p_fulfillment_type = 'delivery' THEN p_latitude ELSE NULL END,
    CASE WHEN p_fulfillment_type = 'delivery' THEN p_longitude ELSE NULL END,
    CASE WHEN p_fulfillment_type = 'pickup' THEN p_pickup_date ELSE NULL END,
    CASE WHEN p_fulfillment_type = 'pickup' THEN trim(p_pickup_time_slot) ELSE NULL END,
    v_subtotal,
    v_subtotal,
    'pending',
    'Payment Pending',
    NULLIF(trim(COALESCE(p_customer_notes, '')), '')
  )
  RETURNING id INTO v_order_id;

  -- Insert order item snapshots
  INSERT INTO public.order_items (
    order_id,
    product_id,
    product_name_snapshot,
    unit_price_snapshot,
    quantity,
    line_total
  )
  SELECT
    v_order_id,
    p.id,
    p.name,
    p.price,
    (elem ->> 'quantity')::integer,
    round(p.price * (elem ->> 'quantity')::integer, 2)
  FROM jsonb_array_elements(p_items) AS elem
  JOIN public.products p ON p.id = (elem ->> 'product_id')::uuid;

  -- Record initial timeline entry
  INSERT INTO public.order_status_history (order_id, status, note, changed_by)
  VALUES (v_order_id, 'Payment Pending', 'Order created. Awaiting UPI payment.', v_user_id);

  -- Clear persisted cart items for this customer
  DELETE FROM public.cart_items WHERE user_id = v_user_id;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'total_amount', v_subtotal,
    'payment_status', 'pending',
    'order_status', 'Payment Pending',
    'deduplicated', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_order(text, text, text, text, date, text, text, double precision, double precision, text, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order(text, text, text, text, date, text, text, double precision, double precision, text, jsonb, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- RPC 3: submit_upi_reference
-- Customer submits optional/provided UPI transaction reference.
-- NEVER marks order as paid or confirmed; keeps verification pending for owner.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_upi_reference(
  p_order_id uuid,
  p_payment_reference text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_order public.orders%ROWTYPE;
  v_ref text;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.order_status = 'Cancelled' OR v_order.payment_status = 'paid' THEN
    RAISE EXCEPTION 'Payment reference cannot be updated for this order state' USING ERRCODE = '22023';
  END IF;

  v_ref := NULLIF(trim(COALESCE(p_payment_reference, '')), '');

  UPDATE public.orders
  SET payment_reference = COALESCE(v_ref, payment_reference),
      payment_status = 'verification_submitted',
      order_status = 'Payment Verification Required',
      updated_at = now()
  WHERE id = p_order_id;

  INSERT INTO public.order_status_history (order_id, status, note, changed_by)
  VALUES (
    p_order_id,
    'Payment Verification Required',
    CASE
      WHEN v_ref IS NOT NULL THEN 'Customer submitted UPI reference: ' || v_ref
      ELSE 'Customer marked UPI payment as completed. Pending owner verification.'
    END,
    v_user_id
  );

  RETURN jsonb_build_object(
    'order_id', p_order_id,
    'payment_status', 'verification_submitted',
    'order_status', 'Payment Verification Required',
    'payment_reference', v_ref
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_upi_reference(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_upi_reference(uuid, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- RPC 4: admin_verify_payment_and_confirm
-- Owner manually verifies UPI payment -> sets paid & Confirmed.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_verify_payment_and_confirm(
  p_order_id uuid,
  p_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid;
  v_order public.orders%ROWTYPE;
BEGIN
  v_admin_id := auth.uid();
  IF v_admin_id IS NULL OR NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Unauthorized: admin access required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.order_status = 'Cancelled' THEN
    RAISE EXCEPTION 'Cannot verify payment for a cancelled order' USING ERRCODE = '22023';
  END IF;

  UPDATE public.orders
  SET payment_status = 'paid',
      order_status = 'Confirmed',
      verified_by = v_admin_id,
      verified_at = now(),
      updated_at = now()
  WHERE id = p_order_id;

  INSERT INTO public.order_status_history (order_id, status, note, changed_by)
  VALUES (
    p_order_id,
    'Confirmed',
    COALESCE(NULLIF(trim(COALESCE(p_note, '')), ''), 'Payment verified by owner. Order confirmed.'),
    v_admin_id
  );

  RETURN jsonb_build_object(
    'order_id', p_order_id,
    'payment_status', 'paid',
    'order_status', 'Confirmed'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_verify_payment_and_confirm(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_verify_payment_and_confirm(uuid, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- RPC 5: admin_update_order_status
-- Enforces valid transitions and requires payment verification before prep/completion.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_update_order_status(
  p_order_id uuid,
  p_new_status text,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid;
  v_order public.orders%ROWTYPE;
  v_clean_reason text;
BEGIN
  v_admin_id := auth.uid();
  IF v_admin_id IS NULL OR NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Unauthorized: admin access required' USING ERRCODE = '42501';
  END IF;

  IF p_new_status NOT IN (
    'Payment Pending',
    'Payment Verification Required',
    'Confirmed',
    'Preparing',
    'Ready for Pickup',
    'Completed',
    'Cancelled'
  ) THEN
    RAISE EXCEPTION 'Invalid order status' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_new_status IN ('Confirmed', 'Preparing', 'Ready for Pickup', 'Completed')
     AND v_order.payment_status <> 'paid' THEN
    RAISE EXCEPTION 'Payment must be manually verified before moving order to %', p_new_status USING ERRCODE = '22023';
  END IF;

  v_clean_reason := NULLIF(trim(COALESCE(p_reason, '')), '');
  IF p_new_status = 'Cancelled' AND v_clean_reason IS NULL THEN
    RAISE EXCEPTION 'A cancellation reason is required' USING ERRCODE = '22023';
  END IF;

  UPDATE public.orders
  SET order_status = p_new_status,
      cancellation_reason = CASE WHEN p_new_status = 'Cancelled' THEN v_clean_reason ELSE cancellation_reason END,
      updated_at = now()
  WHERE id = p_order_id;

  INSERT INTO public.order_status_history (order_id, status, note, changed_by)
  VALUES (
    p_order_id,
    p_new_status,
    CASE
      WHEN p_new_status = 'Cancelled' THEN 'Cancelled: ' || v_clean_reason
      WHEN v_clean_reason IS NOT NULL THEN v_clean_reason
      ELSE 'Order status updated to ' || p_new_status
    END,
    v_admin_id
  );

  RETURN jsonb_build_object(
    'order_id', p_order_id,
    'order_status', p_new_status,
    'payment_status', v_order.payment_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_order_status(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_order_status(uuid, text, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- RPC 6: admin_update_enquiry_status
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_update_enquiry_status(
  p_enquiry_id uuid,
  p_new_status text,
  p_admin_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid;
BEGIN
  v_admin_id := auth.uid();
  IF v_admin_id IS NULL OR NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Unauthorized: admin access required' USING ERRCODE = '42501';
  END IF;

  IF p_new_status NOT IN ('New', 'Contacted', 'Accepted', 'Rejected') THEN
    RAISE EXCEPTION 'Invalid enquiry status' USING ERRCODE = '22023';
  END IF;

  UPDATE public.customized_enquiries
  SET enquiry_status = p_new_status,
      admin_notes = COALESCE(NULLIF(trim(COALESCE(p_admin_notes, '')), ''), admin_notes),
      updated_at = now()
  WHERE id = p_enquiry_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Enquiry not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN jsonb_build_object(
    'enquiry_id', p_enquiry_id,
    'enquiry_status', p_new_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_enquiry_status(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_enquiry_status(uuid, text, text) TO authenticated;
