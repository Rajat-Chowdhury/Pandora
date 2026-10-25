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

## 3. Open OAuth sign-up (D-195/D-344/D-345) — live verified 2026-10-22
*Was invite-only (D-25, sign-ups off since 2026-10-15).*
- **Authentication → Sign In / Providers → Supabase Auth**: turn **on** "Allow new users to sign up".
- Live Auth `/settings` now reports `disable_signup: false`. Dashboard changes initially disagreed with runtime; the user approved a hosted project restart, then signup was enabled and saved again. Local config does not update the hosted project.
- **Authentication → Sign In / Providers → Email**: disabled at the user's request (D-345); live `/settings` reports `external.email: false`. Existing email-flow source is retained, but public login/signup omit it and reset pages redirect to sign-in. Do not re-enable without the user's instruction.
- **Authentication → Attack Protection**: turn on **Prevent use of leaked passwords** if your plan has it (the security advisor flags it as off).

## 4. Production URLs — verified 2026-10-22 (D-346)
**Authentication → URL Configuration**
- Site URL: `https://pandoragg.vercel.app`
- Allowed return URLs: `https://pandoragg.vercel.app/**` and `http://localhost:3100/**`.
- GitHub provider callback: `https://ublwidjyqtlagzifegus.supabase.co/auth/v1/callback`. This is distinct from Pandora's `/auth/callback` return URL.

## GitHub OAuth — verified 2026-10-22

Pandora OAuth app: https://github.com/settings/applications/3955535. Homepage is `https://pandoragg.vercel.app/`, description is Save design inspiration and find it again, and the exact Supabase callback above is registered without wildcard matching. Device Flow is off. The user entered the client ID/secret in Supabase; no secret is in this repo. Live Auth reports GitHub enabled. A real, user-approved GitHub authorization completed through Supabase and returned to the existing local workspace. Fresh-account onboarding and the deployed production frontend were not exercised.

## Dribbble OAuth — real sign-in verified 2026-10-23

Registered application: https://dribbble.com/account/applications/270932. Verified live homepage and exact Supabase callback above. User supplied `SUPABASE_SECRET_KEY`, `DRIBBBLE_CLIENT_ID` and `DRIBBBLE_CLIENT_SECRET` in ignored `.env.local`; these are never client-side environment variables.

Created and read back `custom:dribbble` using the installed Supabase admin SDK: `provider_type: oauth2`, `scopes: [public]`, `pkce_enabled: true`, `email_optional: true`, `enabled: true`. Authorization/token URLs are `https://dribbble.com/oauth/authorize` and `https://dribbble.com/oauth/token`. Userinfo URL is `https://pandoragg.vercel.app/auth/dribbble/userinfo`. No issuer or JWKS is fabricated. This project dashboard's creation form currently only supports OIDC, so use `auth.admin.customProviders` for generic OAuth2 administration.

The userinfo adapter forwards the bearer token only to the fixed `https://api.dribbble.com/v2/user` endpoint, bounds the response/time, and converts Dribbble's verified numeric `id` to Supabase's required string `sub`. It returns public identity fields only, without email or verification claims. No account is linked merely by a matching display name; a Dribbble identity without email may create its own Pandora account and onboarding flow.

Rollout verified: deployed the adapter, confirmed unauthenticated requests return 401 with `Cache-Control: no-store`, enabled the provider and completed real OAuth after the user clicked Authorize themselves. Pandora reached onboarding with the supplied name; Supabase's detailed user lookup confirmed a `custom:dribbble` identity without an email address. Public auth now includes all three providers with no temporary feature flag. The development-only `/tokens/auth?oauth=1` previews the same buttons. Setup secrets are not required by normal Dribbble sign-in after Supabase configuration; do not upload them to the frontend or Vercel for this integration.

## 5. ~~Magic link template~~ no longer used
The magic-link sign-in was removed (D-195). Email links now confirm a sign-up or open a password reset; see §7.

## 6. Google sign-in ✅ done 2026-10-15 (Google Cloud project `designkit-511717`, app in **Testing**: only listed test users can sign in)
1. In Google Cloud Console → **APIs & Services → Credentials**, create an **OAuth client ID** (Web application).
2. Authorized redirect URI: `https://<ref>.supabase.co/auth/v1/callback`
3. In Supabase → **Authentication → Sign In / Providers → Google**: enable it, and paste the client ID and secret.

With signup enabled, provider-verified first-time Google identities create an account through the existing sign-in flow. Supabase handles identity linking; Pandora sends accounts without a completed profile to `/app/welcome`. Do not create users from unverified callback parameters or bypass failed token validation.

**Open sign-up (D-195):** while the app is in **Testing**, only listed test users can use Google. Publish it in Google Cloud → Google Auth Platform → **Audience → Publish app**. With only the basic scopes (email, profile, openid) no Google verification is needed, but the consent screen should have the app name, logo, home page and privacy policy links filled in.

**Rotate the secret:** the current client secret was pasted into a chat. In Google Cloud → Clients → *Pandora web (Supabase)* → **Add secret**, paste the new one into Supabase → Google → Client Secret, save, then disable and delete the old one.

## 7. Retained code-only password recovery (D-290) — paused by D-345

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

## Workspace suggestion preferences (D-410)

Apply `supabase/migrations/20261025000001_workspace_messages.sql` before activating the new cards. It creates an RLS-protected account preference table and a narrowly scoped, authenticated RPC for visit counts, atomic display claims, snoozing and marking Share answered. No saved URLs, titles, tags or message text enter this table or analytics. Browser install preferences use localStorage and cannot identify another browser or physical-device installation; clearing browser storage can reset that preference. Missing migration, account state or browser storage suppresses the cards. Visits start counting when this feature is enabled; entries within 30 minutes remain one visit. Legacy share answers are retained. This migration has been verified in local PostgreSQL tests and has not been applied to hosted Supabase by this task.
