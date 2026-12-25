# Hala Cosmetics

Natural small-batch cosmetics storefront built with **React + Vite + TypeScript + Three.js + GSAP + Supabase**, ready for **Vercel**.

## Setup (Online: Supabase + Vercel)

1. **Database & Seed (Supabase SQL Editor):**
   - Run [supabase_setup.sql](./supabase_setup.sql) (creates tables, indexes, 27 governorates, 12 products, 10 reviews).
   - Run [supabase_rls_and_storage.sql](./supabase_rls_and_storage.sql) (enables RLS, Storage bucket `product-media`, and secure order RPCs `place_order`, `lookup_order`, `report_vodafone_transfer`).

2. **Admin Account (Supabase Authentication):**
   - Enable **Email** provider under `Authentication > Providers`.
   - Disable **Allow new users to sign up** so only admins you create manually can access `/admin`.
   - Add Hala's admin user under `Authentication > Users`.

3. **Environment Variables (Local `.env` & Vercel):**
   Copy `.env.example` to `.env` and add both keys in Vercel Project Settings → Environment Variables:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
   ```

4. **Local Development:**
   ```bash
   npm install
   npm run dev
   ```
   Open `http://localhost:5173` (admin dashboard at `/admin`).

5. **Production Build:**
   ```bash
   npm run build
   ```
   Vercel automatically builds `dist/` and applies SPA routing from [vercel.json](./vercel.json).
