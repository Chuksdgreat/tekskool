# TekSkool: Learn. Teach. Earn.

A multi-instructor online learning marketplace (Next.js 14 App Router, React, Supabase, Paystack/Flutterwave, Bunny Stream/Cloudflare Stream). Owned and operated by 001TechIQ.

## What is in the box

| Area | Status |
|---|---|
| Public site: home, catalogue (search, filters, sort, pagination), course page, categories, instructor profiles, about, FAQ, contact, newsletter | Built |
| Auth: email and password, email confirmation, password reset (Supabase Auth) | Built |
| Student: dashboard, resume learning, progress, resources, reviews, certificates, purchase history, profile | Built |
| Instructor: application, course builder (modules, lessons, ordering, thumbnails, resources, Bunny upload), submit for approval, stats, students, sales, earnings ledger, withdrawals, coupons, payout details | Built |
| Admin: analytics, applications, course approvals, courses (suspend, feature), students, instructors, categories, orders and refunds, commission rules, earnings, withdrawals, reviews moderation, settings, audit log, CSV exports | Built |
| Payments: server-side init and verification, webhooks, coupons, free enrolment, refunds | Built, needs your keys |
| Video: signed embed tokens, access check on every play, resume and progress | Built, needs your keys |
| Database: 25 tables, RLS, column-level grants, atomic money functions | Built |

**Not yet verified:** this code was written without network access, so it has not been through `npm install`, `next build` or a live Supabase project. Run through the checklist at the bottom before going live.

## 1. Local setup

```bash
npm install
cp .env.example .env.local     # fill in values, see below
npm run dev                    # http://localhost:3000
```

## 2. Supabase setup

1. Create a project at supabase.com.
2. SQL Editor: run, in order, `supabase/migrations/001_schema.sql`, `002_rls.sql`, `003_functions.sql`.
3. Project Settings > API: copy the URL, `anon` key and `service_role` key into `.env.local`.
4. Authentication > URL Configuration: set Site URL to your site (`http://localhost:3000` locally) and add `<site>/auth/callback` to Redirect URLs.
5. Create your first admin. Register normally on the site, then in the SQL Editor:
   ```sql
   update profiles set role = 'admin' where email = 'you@example.com';
   ```
   This is the only way to create an admin. Everyone else registers as a student; instructors are promoted by approving their application.
6. Storage buckets (`thumbnails`, `avatars` public; `resources` private) are created by migration 002.

## 3. Third-party credentials (none are invented; you must supply them)

| Variable | Where to get it |
|---|---|
| `PAYSTACK_SECRET_KEY` | Paystack Dashboard > Settings > API Keys. Set webhook URL to `https://YOUR_SITE/api/webhooks/paystack` |
| `FLW_SECRET_KEY`, `FLW_SECRET_HASH` | Flutterwave Dashboard > Settings > API and Webhooks. Webhook URL `https://YOUR_SITE/api/webhooks/flutterwave`, secret hash must match `FLW_SECRET_HASH` |
| `BUNNY_LIBRARY_ID`, `BUNNY_STREAM_API_KEY` | Bunny > Stream > your library > API |
| `BUNNY_EMBED_TOKEN_KEY` | Library > Security > turn on **Embed view token authentication**, copy the key. Also restrict allowed referrers to your domain |
| `CF_STREAM_*` (optional) | Cloudflare Stream signing key (API: `POST /accounts/:id/stream/keys`). Instructors paste existing Cloudflare video IDs; in-app upload is Bunny only |

Paystack and Flutterwave are each offered only if their key is set. Prices are NGN. For international cards, enable them on your Paystack/Flutterwave account; USD pricing is a future extension (orders already carry a `currency` column).

## 4. Deploy to Vercel

1. Push the project to GitHub and import it in Vercel (framework: Next.js).
2. Add every variable from `.env.example` in Project Settings > Environment Variables. `SUPABASE_SERVICE_ROLE_KEY` and all payment/video secrets must NOT be exposed to the browser (only `NEXT_PUBLIC_*` are).
3. Set `NEXT_PUBLIC_SITE_URL` to your production URL, update Supabase Auth URLs, and set the payment webhook URLs.
4. Deploy.

## 5. How the important rules are enforced

- **Payments:** the browser never sends a price. `/api/checkout` computes the price and coupon on the server and creates an order. Access is granted only by `fn_complete_order`, which runs after the server asks Paystack/Flutterwave to confirm the payment. The redirect callback and the webhook both call the same function; it locks the order row, so retries cannot double-enrol or double-commission. Amount and currency must match the order exactly.
- **Duplicates:** unique constraints on orders (one paid order per user and course), payments (provider reference), enrolments (user and course), commissions (one per order), ledger entries (per commission/withdrawal) and payout references.
- **Commission:** calculated in SQL at verified payment: course override, else instructor rate, else platform default. TekSkool-owned courses (created by admins) keep 100%. Rates change future sales only.
- **Ledger:** `instructor_earnings` is append-only and signed. Available balance is its sum. A withdrawal request writes a negative hold; rejection writes a reversal; refunds write a negative entry. If a refund lands after a payout, the balance can go negative and blocks further withdrawals until it recovers.
- **Video:** video IDs live in `lesson_videos`, invisible to public queries. `/api/video/token` checks enrolment, ownership, admin or free preview, then issues a 3-hour signed embed URL. Play, pause, fullscreen and speed come from the host player; the app adds resume, tracking and completion through the Player.js / Stream SDK.
- **Privacy:** instructors see their own courses, sales and earnings only (RLS). They get student first-party data only through `fn_instructor_enrolments` (name and progress, no email). Bank details are in a separate table readable by the owner and admins.
- **Roles:** `profiles.role` cannot be changed from the client (column grants + no update policy). Course `status`, featured flag and commission fields are not writable by instructors; submission goes through `fn_submit_course`.

## 6. Manual payouts (v1) and automation later

Admin > Withdrawals: pay the instructor from your bank, enter the transfer reference, click Mark as paid. To automate later, replace the "pay" step with a Paystack Transfers / Flutterwave Payouts call inside `reviewWithdrawal` in `lib/actions/admin.ts`; the ledger and statuses already model it.

## 7. Pre-launch checklist

1. `npm install && npm run typecheck && npm run build` and fix anything reported.
2. Register, promote yourself to admin, apply as a second user, approve, create a course, upload a video, submit, approve, buy with Paystack **test** keys, confirm: enrolment, commission, instructor ledger, progress, certificate.
3. Test a refund and a withdrawal end to end.
4. Confirm RLS from a second account: try reading another instructor's earnings and an unpurchased lesson token. Both must fail.
5. Add Terms of Service, Privacy Policy and instructor terms pages (not included; get legal review). Add a transactional email provider for application and payout notices (not included).

## Known limits of this MVP

- Refunds are full-refund only. No partial refunds.
- Contact messages and newsletter signups are stored (visible to admins in the database); no email is sent.
- Admin cannot yet browse contact messages or newsletter subscribers in the UI.
- Edits to a published course go live immediately. Add re-review if your policy requires it.
- No tests are included.
