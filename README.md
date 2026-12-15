# Perpetual Computer Institute Student Portal

Next.js starter application with Supabase authentication/database, student dashboard, admin result publishing and Paystack transaction initialization + server-side verification.

## Setup Supabase
1. Open your Supabase project → SQL Editor → New query.
2. Paste and run `supabase/schema.sql`.
3. Register your administrator account through the portal after deployment.
4. Run `supabase/ADMIN_SETUP.sql` to promote `akorskyprince@gmail.com` to admin. Change that email first if your admin account uses another address.
5. Configure Authentication URL settings with your deployed Vercel URL.

## Environment variables
Set these in Vercel → Project → Settings → Environment Variables:
- `NEXT_PUBLIC_SUPABASE_URL` = Supabase Project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` = Supabase publishable key
- `SUPABASE_SERVICE_ROLE_KEY` = Supabase secret/service role key (server only)
- `PAYSTACK_SECRET_KEY` = Paystack secret key; use test key until fully tested
- `NEXT_PUBLIC_SITE_URL` = deployed Vercel URL, e.g. https://your-project.vercel.app

Never expose the Supabase secret/service-role key or Paystack secret key in browser code, GitHub, or screenshots.

## Upload to GitHub
Upload the contents of this folder to the root of `akorskyprince-art/perpetual-student-portal`, preserving folders. Then import/redeploy in Vercel. Framework preset should be Next.js.

## Fees configured
1 month ₦17,000; 2 months ₦27,000; 6 months ₦37,000; certificate ₦2,000.

## Important before real use
This is a first working portal foundation, not a fully audited production school-management system. Test registration, access control, Paystack test transactions, and RLS using separate student/admin accounts before accepting real payments or storing real student records. The current version does not yet include downloadable receipts, profile editing, attendance, certificates, bulk result upload, password reset UI or admin payment reports.
