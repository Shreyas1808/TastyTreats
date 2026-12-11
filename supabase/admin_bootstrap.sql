-- Tasty Treats - Admin Bootstrap Script
-- Run this in the Supabase SQL Editor AFTER the owner has signed in once
-- via Google OAuth on the website.
-- Replace 'owner@example.com' with the authorized admin email address.

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'
FROM auth.users
WHERE lower(email) = lower('owner@example.com')
ON CONFLICT (user_id) DO UPDATE
SET role = 'admin';
