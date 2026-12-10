# Rokade

A coming-soon / waitlist site for Rokade, chess nights at bars and kava
bars across South Florida. Collects signups (name, email, phone, chess
level, nearest city) to gauge interest before pitching specific venues.

Rokade is an independent, working brand, not affiliated with Chess.com,
ChessUp, ChessBar, or any other chess platform or venue.

## Stack

- **Next.js 14** (App Router) + **Tailwind CSS**, deployed to Vercel
- **Supabase** (Postgres) for waitlist signups
- **Resend** for the signup confirmation email

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the values below.
3. Create the Supabase table: run `supabase/schema.sql` against your
   project (SQL editor or `psql`). It's additive-only — safe to run
   against the Supabase project this repo used to run a different app on.
4. `npm run dev`

### Environment variables

| Variable | Required for | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | storing waitlist signups | Without these, the waitlist form returns an error instead of saving anything. |
| `RESEND_API_KEY` / `RESEND_FROM_EMAIL` | confirmation email | Without `RESEND_API_KEY`, signups are still saved, they just don't also get a confirmation email. |
| `NEXT_PUBLIC_BASE_URL` | page metadata/SEO | Your deployed domain. |

## Architecture notes

- No user accounts. Joining the waitlist is just a name/email/phone/chess
  level/(optional) city stored in the `waitlist` table, not a Supabase Auth
  signup.
- `lib/supabase/client.ts` / `lib/supabase/server.ts` (session-aware,
  `@supabase/ssr`-based) are carried over from this repo's previous app and
  currently unused by any page — kept in place in case a future
  admin/login view needs them.
