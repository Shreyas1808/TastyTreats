# Tasty Treats – Mythri's Home Kitchen

Production full-stack storefront, pickup/future-delivery ordering system, UPI QR manual verification workflow, customized cake enquiry portal, and protected admin dashboard built with **Next.js (TypeScript)**, **Tailwind CSS**, and **Supabase**.

---

## 1. Environment Variables Required

Copy `.env.example` to `.env.local` and supply your Supabase project credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-publishable-key
SUPABASE_SERVICE_ROLE_KEY=sb_secret_your-service-role-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

> **Security Note:** Never prefix `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_` or expose it in client code.

---

## 2. Supabase Database & Storage Setup

Run the SQL migrations in `supabase/migrations/` in exact numerical order in your Supabase **SQL Editor** (or via `supabase db push`):

1. `supabase/migrations/001_initial_schema.sql` — Creates `profiles`, `user_roles`, `categories`, `products`, `price_history`, `cart_items`, `orders`, `order_items`, `order_status_history`, `customized_enquiries`, and `business_settings`, plus indexes and the `auth.users` provisioning trigger.
2. `supabase/migrations/002_rls_and_rpcs.sql` — Enables RLS across all tables, revokes direct product/order mutations, and installs `is_admin`, `admin_update_product_price`, `create_order`, `submit_upi_reference`, `admin_verify_payment_and_confirm`, `admin_update_order_status`, and `admin_update_enquiry_status`.
3. `supabase/migrations/003_storage_buckets.sql` — Creates `business-assets`, `enquiry-references` (private), and `product-images` (reserved) buckets with storage RLS policies.
4. `supabase/migrations/004_seed_data.sql` — Seeds initial Shivamogga business configuration, 7 categories, and the exact 25 products (with `image_url = NULL` and Tuesday/Wednesday availability on `Sourdough Bread`).

---

## 3. Google OAuth Setup in Supabase

1. Open **Google Cloud Console** → **APIs & Services** → **Credentials** → Create an **OAuth 2.0 Client ID** (Web application).
2. Add Authorized Redirect URI from your Supabase Dashboard (**Authentication → Providers → Google**):
   `https://<your-project-id>.supabase.co/auth/v1/callback`
3. Paste the **Client ID** and **Client Secret** into **Supabase Dashboard → Authentication → Providers → Google** and enable it.
4. Under **Supabase Dashboard → Authentication → URL Configuration**:
   - **Site URL:** `http://localhost:3000` (update to your Vercel production URL after deploying).
   - **Redirect URLs:** Add BOTH customer and admin callback URLs:
     - `http://localhost:3000/auth/callback`
     - `http://localhost:3000/admin/auth/callback`
     - `https://your-domain.vercel.app/auth/callback`
     - `https://your-domain.vercel.app/admin/auth/callback`

---

## 4. Admin Account Initialization (Email & Password Only)

1. The `/admin/login` portal uses **email and password authentication only** (`tastytreatssmg@gmail.com`). Google Sign-In is disabled on `/admin/login` while remaining active for customers on the storefront.
2. If the authorized admin account (`tastytreatssmg@gmail.com`) was originally created via Google OAuth and does not yet have a password set, click **Forgot Password?** on `/admin/login` (or set a password in **Supabase Dashboard → Authentication → Users**) to receive a password reset link pointing to `/admin/auth/callback?next=/admin/reset-password`.
3. Ensure `http://localhost:3000/admin/auth/callback` (and your production Vercel `/admin/auth/callback`) are listed in **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**.

---

## 5. Owner-Supplied Assets & Settings

The following placeholders are intentionally uninvented and ready for configuration:

1. **Official Logo:** Place the logo file at `public/brand/tasty-treats-logo.png` OR upload it in **Admin → Business Settings → Business Details & Logo**.
2. **UPI QR Code:** Upload in **Admin → Business Settings → UPI QR Payment Configuration**.
3. **Three Pickup Time Slots:** Enter and enable the 3 pickup time slots in **Admin → Business Settings → Pickup Time Slots & Delivery**. Until configured, customers see *"Pickup time slots will be announced shortly."* and checkout is blocked.
4. **Product Images:** All 25 product `image_url` fields start `NULL` with cream placeholders.

---

## 6. Local Development & Verification

```bash
npm install
npm run typecheck
npm test
npm run build
npm run dev
```

---

## 7. Vercel Deployment

1. Push this repository to GitHub/GitLab/Bitbucket and import it in **Vercel**.
2. Add the environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`) in **Vercel Project Settings → Environment Variables**.
3. Deploy and add the production `/auth/callback` URL to Supabase Authentication Redirect URLs.
