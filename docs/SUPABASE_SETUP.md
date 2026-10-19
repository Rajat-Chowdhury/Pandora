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

## 7. Email sender and templates (Q-10, D-195) ⏳ to do
Supabase's built-in email sends only a few messages an hour and can't use custom templates, so codes need custom SMTP.
1. Create an SMTP account (for example Resend, free tier) and verify a sending domain.
2. **Authentication → Emails → SMTP Settings**: enable custom SMTP and enter the host, port, user, password, sender email and sender name ("Pandora").
3. **Authentication → Rate Limits**: raise "emails sent per hour" from the default to fit your traffic.
4. **Authentication → Emails → Templates → Confirm signup**: subject `Your Pandora code`, body:
```html
<p>Your Pandora code is <strong>{{ .Token }}</strong>.</p>
<p>Enter it on the sign-up screen, or <a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=signup">confirm in one click</a>.</p>
```
5. **Templates → Reset Password**: subject `Reset your Pandora password`, body:
```html
<p>Your Pandora reset code is <strong>{{ .Token }}</strong>.</p>
<p>Enter it on the reset screen, or <a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/reset/new">choose a new password</a>.</p>
```
Both links use `token_hash`, so they work on a different device from the one that asked.
6. At launch, set **Site URL** to the production URL and add `https://<domain>/**` to Redirect URLs (§4).

## Check it worked
- `npm run dev -- -p 3100`, open `/signup`, create an account with a new email. A 6-digit code arrives; entering it lands on `/app/welcome`.
- Finish onboarding: you land on `/app`, the profile menu shows your name and picture, and your picked interests appear as tags. Signing in again skips onboarding.
- `/reset`: the code (or link) leads to "Choose a new password", then `/app`.
- Sign up again with the same email: the same "We sent a code" reply, and no email arrives.

## Feedback (D-158) — migration pending

Run `supabase/migrations/20261018010000_feedback.sql` in the linked project’s SQL Editor before accepting feedback. This session has no Supabase admin connector, linked CLI project or admin credentials, so the migration has not been applied. It creates `public.feedback` with authenticated own-user insertion only; clients cannot read, update or delete feedback. Review submissions in **Table Editor → feedback**; user IDs link to Authentication → Users. No email delivery or admin inbox is included.
