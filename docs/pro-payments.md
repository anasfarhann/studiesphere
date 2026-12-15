# Buying Pro with CHIP

Pro costs one payment of the launch price (`PRO_PRICE` in `src/features/plans/limits.ts`, RM19.90) and keeps the
person on Pro for good (`profiles.plan = 'pro'`). Promo codes still work as before.

## How it works
1. Settings > Plan shows **Get Pro for RM19.90** to a Free person, only when checkout is set up (below).
2. The server records a row in `pro_payments`, makes a CHIP purchase for 1990 sen with that row as its reference,
   and sends the person to CHIP's hosted checkout (FPX, DuitNow QR, e-wallets, cards).
3. CHIP sends the person back to `/app/settings/pro/return?ref=<row>` and calls `/api/chip/callback`. Both only
   take an id and ask CHIP itself whether the purchase is paid, for the right brand, reference, currency and amount.
   Then `mark_pro_paid` marks the row paid and sets the plan, once (repeat calls change nothing).

## To turn it on (owner)
1. Apply `supabase/migrations/0017_pro_payments.sql` to the Supabase project (and run
   `supabase/tests/0017_pro_payments.test.sql` to check it).
2. In CHIP: Developers page for the secret key, Developers > Brands for the brand ID.
3. In Vercel, set server-only environment variables:
   - `CHIP_SECRET_KEY`, `CHIP_BRAND_ID`
   - `SUPABASE_SERVICE_ROLE_KEY` (already used for account deletion; checkout needs it too)
   - `NEXT_PUBLIC_SITE_URL` so CHIP's return and callback addresses use the real domain
   - `CHIP_ALLOW_TEST=1` only on a preview that uses CHIP test keys, never in production
4. Try a test purchase on a preview with test keys before setting live keys in production.

## Before launch
- The Terms and Privacy pages still say payments aren't live (`src/features/legal/copy.ts`); they need updating
  and checking.
- CHIP's callback is also signed (`X-Signature`, CHIP's public key). The app doesn't need it because it re-reads the
  purchase from CHIP, but it can be added.
