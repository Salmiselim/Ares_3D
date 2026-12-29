/* ============================================
   ARES 3D Studio — Supabase connection (products + admin)
   --------------------------------------------
   Supabase stores the products and their photos, and handles the
   admin login. See README.md → "Admin panel" for the 5-minute setup.

   Paste your project's values below:
     Supabase dashboard → Project Settings → API (or "Data API"):
       - Project URL          → url
       - anon / public key    → anonKey
   The anon key is meant to be public: what it can do is limited by
   the security rules in supabase/setup.sql (only the admin can edit).

   While these still say YOUR_…, the shop shows the starter products
   from products.ts and the admin page explains how to finish setup.
   ============================================ */

export const SUPABASE_CONFIG = {
  url: 'https://odlqajnypcjacjlspbrj.supabase.co',
  anonKey:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9kbHFham55cGNqYWNqbHNwYnJqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg1NjA3MzUsImV4cCI6MjExNDEzNjczNX0.hQdE0VznPCRq1ff8t67QpB05aeQZ9rKiKFR6nfrG9nU',
  /** Only this account can use /admin. Keep in sync with is_admin() in supabase/setup.sql. */
  adminEmail: 'aresstudio26@gmail.com',
  /** Storage bucket for product photos (created by setup.sql). */
  imageBucket: 'product-images',
};

export const isSupabaseConfigured = (): boolean =>
  !SUPABASE_CONFIG.url.startsWith('YOUR_') && !SUPABASE_CONFIG.anonKey.startsWith('YOUR_');
