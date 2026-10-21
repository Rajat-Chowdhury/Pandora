# Supabase setup (one-time, in the dashboard)

The code can't do these steps for you. Do them in order; each one takes about a minute.

## 1. Env vars ✅ done (2026-10-15, written from the Supabase MCP)
Copy `.env.example` to **`.env.local` in the project root**, then fill in the values from **Project Settings → API**:
```
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…
```

## 2. Database schema ✅ applied (2026-10-15, via the Supabase MCP; RLS and advisors checked)
**SQL Editor → New query**: paste `supabase/migrations/20261015000000_init.sql` and click **Run**.
Or use the CLI: `npx supabase login`, then `npx supabase link --project-ref <ref>`, then `npx supabase db push`.

## 3. Open sign-up (D-195) ⏳ to do
*Was invite-only (D-25, sign-ups off since 2026-10-15).*
- **Authentication → Sign In / Providers → Supabase Auth**: turn **on** "Allow new users to sign up".
- **Authentication → Sign In / Providers → Email**: keep **Email** enabled and **Confirm email** on. Set **Minimum password length** to **8** (the app checks 8 too). Leave **Email OTP length** at 6 (the app accepts 6–10 digits).
- **Authentication → Attack Protection**: turn on **Prevent use of leaked passwords** if your plan has it (the security advisor flags it as off).

## 4. URLs ✅ done 2026-10-15 (Site URL `http://localhost:3100`, redirect `http://localhost:3100/**`)
**Authentication → URL Configuration**
- Site URL: `http://localhost:3100` (change it to the production URL at launch)
- Redirect URLs: `http://localhost:3100/auth/callback` (add the production URL later)

## 5. ~~Magic link template~~ no longer used
The magic-link sign-in was removed (D-195). Email links now confirm a sign-up or open a password reset; see §7.

## 6. Google sign-in ✅ done 2026-10-15 (Google Cloud project `designkit-511717`, app in **Testing**: only listed test users can sign in)
1. In Google Cloud Console → **APIs & Services → Credentials**, create an **OAuth client ID** (Web application).
2. Authorized redirect URI: `https://<ref>.supabase.co/auth/v1/callback`
3. In Supabase → **Authentication → Sign In / Providers → Google**: enable it, and paste the client ID and secret.

Your invited email and your Google account email must match. Supabase links the two automatically.

**Open sign-up (D-195):** while the app is in **Testing**, only listed test users can use Google. Publish it in Google Cloud → Google Auth Platform → **Audience → Publish app**. With only the basic scopes (email, profile, openid) no Google verification is needed, but the consent screen should have the app name, logo, home page and privacy policy links filled in.

**Rotate the secret:** the current client secret was pasted into a chat. In Google Cloud → Clients → *Pandora web (Supabase)* → **Add secret**, paste the new one into Supabase → Google → Client Secret, save, then disable and delete the old one.

## 7. Code-only password recovery (D-290) — hosted setup pending

The reset screen verifies a recovery OTP, then asks for a new password and confirmation. The email must contain the token, not a reset link. Local config does not update the hosted project.

1. Apply `supabase/migrations/20261021020000_reset_account_lookup.sql` in the project's SQL Editor. The restricted lookup checks `auth.users` and is executable only by `service_role`, never anonymous clients.
2. Add `SUPABASE_SECRET_KEY` to the server environment from Project Settings > API. Never prefix it with NEXT_PUBLIC or put it in a browser. Restart the server after adding it. Until this and the migration are configured, reset fails with a temporary-unavailability message instead of claiming an email was sent.
3. Authentication > Emails > Templates > Reset Password: subject `Your Pandora reset code`; paste the complete contents of [recovery.html](../supabase/templates/recovery.html). It uses `{{ .Token }}` and contains no reset link. The same file is configured for local Supabase in config.toml.
4. Keep email OTP length at 6 (the app accepts 6–10 digits). Use custom SMTP for reliable production delivery and appropriate email rate limits; the built-in sender has restrictive limits.
5. Test an existing account: receive a numeric code, verify it, enter matching new passwords, then sign in with that password. Invalid/expired codes stay on verification. A missing email shows an explicit no-account message and sends no email.

The explicit missing-account response is user-requested and reveals whether an email is registered. Recovery requests are limited per email and IP by the existing per-instance limiter; Supabase still enforces delivery/verification limits. Use shared rate limiting before scaling this lookup across multiple server instances.

Sign-up confirmation keeps its existing separate template and code flow.

## Feedback (D-158) — migration pending

Run `supabase/migrations/20261018010000_feedback.sql` in the linked project’s SQL Editor before accepting feedback. This session has no Supabase admin connector, linked CLI project or admin credentials, so the migration has not been applied. It creates `public.feedback` with authenticated own-user insertion only; clients cannot read, update or delete feedback. Review submissions in **Table Editor → feedback**; user IDs link to Authentication → Users. No email delivery or admin inbox is included.
