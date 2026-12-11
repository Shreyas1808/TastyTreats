-- Tasty Treats - Mythri's Home Kitchen
-- Migration 003: Supabase Storage Buckets and Access Policies

-- 1. business-assets (publicly readable for logo & UPI QR; admin-only write)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'business-assets',
  'business-assets',
  true,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO NOTHING;

-- 2. enquiry-references (private bucket; customer owns their folder, admin reads all)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'enquiry-references',
  'enquiry-references',
  false,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- 3. product-images (reserved for future use; NO client/owner upload policies initially)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Policies for business-assets
CREATE POLICY "business_assets_public_read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'business-assets');

CREATE POLICY "business_assets_admin_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'business-assets' AND public.is_admin(auth.uid()));

CREATE POLICY "business_assets_admin_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'business-assets' AND public.is_admin(auth.uid()))
  WITH CHECK (bucket_id = 'business-assets' AND public.is_admin(auth.uid()));

CREATE POLICY "business_assets_admin_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'business-assets' AND public.is_admin(auth.uid()));

-- Policies for enquiry-references (scoped to <user_id>/filename or admin)
CREATE POLICY "enquiry_references_insert_own"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'enquiry-references'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "enquiry_references_select_own_or_admin"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'enquiry-references'
    AND (
      auth.uid()::text = (storage.foldername(name))[1]
      OR public.is_admin(auth.uid())
    )
  );

-- Policies for product-images (public read only; no upload/delete from frontend/admin UI)
CREATE POLICY "product_images_public_read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'product-images');
