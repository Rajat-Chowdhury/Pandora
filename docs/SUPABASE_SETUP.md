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

## 3. Invite-only (D-25) ✅ done 2026-10-15 (sign-ups off; crajat2000@gmail.com invited)
- **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up".
- **Authentication → Users → Invite user**: invite your own email.

## 4. URLs ✅ done 2026-10-15 (Site URL `http://localhost:3100`, redirect `http://localhost:3100/**`)
**Authentication → URL Configuration**
- Site URL: `http://localhost:3100` (change it to the production URL at launch)
- Redirect URLs: `http://localhost:3100/auth/callback` (add the production URL later)

## 5. Magic link that works across devices ⏸ blocked: needs custom SMTP first (Q-10)
**Authentication → Emails → Magic Link**: replace the link in the template with:
```html
<a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">Sign in to Pandora</a>
```
This lets you request a link on your laptop and open it on your phone. The default template only works in the same browser that requested it.

## 6. Google sign-in ✅ done 2026-10-15 (Google Cloud project `designkit-511717`, app in **Testing**: only listed test users can sign in)
1. In Google Cloud Console → **APIs & Services → Credentials**, create an **OAuth client ID** (Web application).
2. Authorized redirect URI: `https://<ref>.supabase.co/auth/v1/callback`
3. In Supabase → **Authentication → Sign In / Providers → Google**: enable it, and paste the client ID and secret.

Your invited email and your Google account email must match. Supabase links the two automatically.

**Testing mode:** add each person you invite under Google Cloud → Google Auth Platform → **Audience → Test users** too, until the app is published.

**Rotate the secret:** the current client secret was pasted into a chat. In Google Cloud → Clients → *Pandora web (Supabase)* → **Add secret**, paste the new one into Supabase → Google → Client Secret, save, then disable and delete the old one.

## Check it worked
- `npm run dev -- -p 3100`, open `/login`, and request a magic link. It should arrive, and the link should land on `/app` showing your email.
- Try an email that wasn't invited. You get the same "If … has an invite" message, but no email arrives.
- Join the waitlist from `/`, then check **Table Editor → waitlist**.

## Feedback (D-158) — migration pending

Run `supabase/migrations/20261018010000_feedback.sql` in the linked project’s SQL Editor before accepting feedback. This session has no Supabase admin connector, linked CLI project or admin credentials, so the migration has not been applied. It creates `public.feedback` with authenticated own-user insertion only; clients cannot read, update or delete feedback. Review submissions in **Table Editor → feedback**; user IDs link to Authentication → Users. No email delivery or admin inbox is included.
