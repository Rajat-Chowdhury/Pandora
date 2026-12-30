# Neon setup (D-438)

Replaces `SUPABASE_SETUP.md`. Neon Free doesn't pause a project for inactivity needing a manual restore: compute sleeps when idle and wakes on the next query.

| Piece | Where |
|---|---|
| Project | `noisy-shadow-32773872`, Singapore, Postgres 17, database `pandora` |
| Queries | Neon **Data API** through `@supabase/postgrest-js` (`lib/db.ts`). The server signs a two-minute ES256 token per request with role `authenticated`, `anon` or `service_role`; row level security reads the account from it |
| Token check | Public key in the `public-keys` bucket (`jwks.json`), audience `pandora`. Only the public half is uploaded |
| Sign-in | **Better Auth** (`lib/auth.ts`) inside the app; tables in schema `auth`, closed to the Data API |
| Thumbnails | Public bucket `thumbs` (`lib/thumbs.ts`). `storage.objects` is a ledger so `guard_thumbnail` limits still apply |

## Environment

See `.env.example`. All values are server-only except `NEXT_PUBLIC_*`. Use a different `BETTER_AUTH_SECRET` per environment; changing it signs everyone out. `BETTER_AUTH_URL` is the exact site origin; locally use port 3100 (`npm run dev -- -p 3100`), the one Google accepts.

## Provider callbacks

| Provider | Callback path |
|---|---|
| Google | `/auth/google` (unchanged since D-287) |
| GitHub | `/auth/callback/github` |
| Dribbble | `/auth/callback/dribbble` |

GitHub and Dribbble apps must list `https://pandoragg.vercel.app` + path. Google already does. A GitHub or Dribbble button appears only when that provider's secret is set. Dribbble shares no email; those accounts get a non-existent `@dribbble.invalid` address that the app never shows.

## Schema changes

Add a file to `db/migrations`, update `lib/database.types.ts`, then run `node --env-file=.env.local db/migrate.mjs`. It applies pending files in one transaction. New tables and functions start with **no** API access: grant explicitly, and enable RLS on every table.

`db/base.sql` recreates what the original migrations expected from Supabase (roles, `auth.uid()`). It runs once, on an empty database.

## Deleting an account

Delete the thumbnails in the bucket folder named after the user's id, then the row in `auth.users`; everything else cascades. Remove the matching `storage.objects` rows.
