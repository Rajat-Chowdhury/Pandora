# Launch abuse controls — Claude/operator handoff

> D-438: Pandora now runs on Neon. Supabase, `SUPABASE_SECRET_KEY` and `supabase/migrations` below describe the earlier rollout; the same rules now live in `db/migrations`. See `NEON_SETUP.md`.

User-approved on 23 October 2026, D-369. The user subsequently authorized committing and pushing today's work to main on 23 October 2026. Hosted migrations were subsequently authorized and applied on 24 October 2026; production environment configuration and real-account/provider smoke tests were not changed or performed. The other security session was stopped before implementation continued here.

## Policies

| Boundary | Limit |
|---|---|
| Retained saved links | 1,000/account |
| New saved links | 200/account/UTC day |
| External metadata previews | 30/account/minute, including AI bulk-add previews and metadata fetched during save |
| Tag nodes / aliases | 1,000 of each/account |
| Tags attached to a link | 10 |
| Manual resource connections | 5,000/account; automatic tag relationships are separate |
| Pandora AI | 60 answered uses/account/UTC day; included JSON repair |
| AI search | No separate per-minute limit |
| In-flight AI work | 60 leases/account across servers and personal/Pandora providers |
| Export | 3/account/minute |
| Thumbnail palette processing | 240/account/minute |
| Thumbnail capture | Server only; existing owned resource; one WebP/resource, at most 1,000 stored objects/account, 1 MB each |

Existing operation rates are retained for save/edit (120/minute), health batches (20/minute), feedback (5/minute), AI connection/model tests and background tagging. Fixed database windows may permit a burst across adjacent window boundaries; they are not sliding windows. `consume_limit()` owns the policies; browser arguments cannot select a limit, identity or window. Authenticated callers can consume only their own allowlisted operation counters. Anonymous counter writes and the old configurable RPC are revoked.

Database write budgets additionally bound repeated item, tag, association, profile, preference, feedback, AI-connection and suggestion mutations. DELETE remains available at caps, including foreign-key cascades; server deletion/undo requests still pass the shared request limiter. Rejected transactions roll their counter updates back, so database guards are data-integrity/accepted-write controls, not an edge firewall that makes rejected HTTP requests free.

## Enforcement and code paths

- `20261023000003_atomic_ai_allowance.sql`: private reservations, fixed 60-use budget, UTC days, row locking, service-only reserve/settle RPCs. Existing `ai_usage` counts are preserved. Pending slots temporarily appear in allowance reads. Success charges once; failure releases; replayed success is idempotent and later failure cannot refund it. Stale holds expire after ten minutes and cannot settle successfully afterwards. Settlement belongs to the original reservation day across midnight. The provider's bounded request/retry lifetime is shorter than the lease.
- `lib/ai.ts` authenticates again before reserving through a server-only client. Missing credentials, missing migrations or accounting errors never fall through to unmetered Pandora calls. Empty provider responses are failures; an answered but malformed JSON response still counts, with one included repair, as previously approved. An ambiguous settlement network failure can mean the database committed despite the unavailable response; successful settlement remains charged and cannot be refunded by retry. Failed cleanup leaves only an expiring hold. No plaintext keys, URLs or prompts enter new quota logs.
- `20261023000004_abuse_limits.sql`: fixed shared operations, per-account serialization, total/daily creation caps, bounded row fields, ownership/identity immutability and association/connection limits. AFTER INSERT enforcement counts only actual insertions, not duplicate `ON CONFLICT DO NOTHING` attempts. Deleting/re-adding does not reset daily creation counts. UTC-day counters are independent of client timestamps. Rollout seeds today's retained saves; already deleted pre-migration creation history cannot be reconstructed.
- Existing over-cap rows are not deleted. New creation is refused; read/export/delete remain possible. `NOT VALID` payload constraints preserve legacy rows at migration time, but subsequent updates must meet the new bounds.
- `lib/rate-limit.ts`: shared protection fails closed on false, malformed responses, RPC errors and thrown network errors. `save_capacity()` is an advisory preflight to avoid waste before metadata/AI; the insert trigger is authoritative against races. A batch near a cap can partially save because the existing UI saves links independently; completed rows remain saved and failed rows return errors.
- `lib/ai-work.ts`: server-only shared in-flight leases wrap every `runAi` provider call, including personal keys and repairs. Personal calls do not spend Pandora's daily allowance. Leases are released in `finally`; a process crash expires after ten minutes. This does not prevent spending all sixty uses in one minute.
- All remaining AI endpoint rate gates now use shared checks. The optional five-minute pending-tag retry backoff is still an in-memory optimization; bypassing it cannot bypass the shared operation rate, in-flight leases or daily budget. Email/password sign-in remains disabled; retained legacy password-reset code still has its old local counter and is outside this signed-in rollout. Do not re-enable email auth without reviewing that path.
- Exports and thumbnail palette processing refuse work before reading/exporting/fetching data if shared protection fails. Bulk previews charge one preview operation per fresh URL. The existing SSRF/time/byte/pixel protections remain.
- Thumbnail client insert/update policies are removed. `storeThumbnail` checks the session-owned item before fetching and uses the server credential only to upload the bounded generated WebP. Storage inserts additionally verify the resource, filename, one-object rule and account count in Postgres. Deletes through the normal app remove stored objects through the Storage API. Direct database item deletion can leave orphaned objects; the 1,000-object cap still bounds these, but garbage collection is deferred. Never delete `storage.objects` metadata directly to pretend the underlying files were removed.
- Tag replacement uses one owned, atomic RPC: validation failure preserves the old selection. New unused tag rows may remain if tag creation succeeded before replacement failed; their account cap still applies.
- Workspace items, tags and manual connections are paginated, so the default API page size does not silently truncate a permitted 5,000-edge or grandfathered library.

## Authorized rollout still required

1. Review and test against a **separate staging Supabase project**, including real Storage uploads and independent concurrent PostgreSQL connections. Do not use production as a load-test target. Review all pending migrations in order, including the earlier Popular migration on which the preference trigger depends. Regenerate database types after authorized application; the local file includes used RPC contracts only.
2. Confirm server-only `SUPABASE_SECRET_KEY` exists in the deployment environment. Never use `NEXT_PUBLIC_*`, browser state, source or chat for it. Both personal AI work leases and trusted capture now require it.
3. Coordinate maintenance/traffic protection and temporarily disable the Pandora gateway during cutover. Apply the new migrations and deploy the matching app as one controlled rollout. An older app ignores a failed post-response `take_shared_ai` result and has a fail-open local limiter fallback; do not leave that older build serving during a database-only cutover. A new build against old migrations intentionally refuses protected work.
4. Verify authenticated direct API caps, anonymous RPC denials, own-account isolation, parallel save/AI requests, UTC reset, failed calls, private exports and real thumbnail upload/delete. No provider secrets or production data should appear in verification output.
5. Rollback must be coordinated as well: disable shared AI and use a reviewed app/database pair. Do not simply deploy the older unmetered path or grant the old public RPCs back. Preserve additive accounting/review data; never drop data without a backup and separate authorization.

## Verification and remaining infrastructure

Local PGlite tests execute the actual migrations with Supabase-like roles and RLS fixtures. Coverage includes policy manipulation denial, anonymous/private-function access, direct total/daily caps, delete/re-add, duplicates, oversized fields, tag limits, 5,000 connections, owned server-only uploads, expired work leases, 60-slot admission, failure release, idempotent settlement and cross-midnight charging. PGlite schedules queries through one engine: `Promise.all` admission tests are **not** proof of independent-connection contention behavior on hosted Postgres. Row-level locks are present; staging multi-connection verification remains a rollout gate.

Provider/helper tests verify reservations precede network work, protection failure never calls providers, lease cleanup runs on failures, missing server configuration refuses work, and included repair does not double-charge. A search-action regression test accepts sixty immediate searches with mocked successful accounting and passes the next quota refusal through; it is not sixty real provider requests. Route tests refuse exports before row reads and palette requests before fetches.

Keep Vercel hosting; no Cloudflare/DNS changes were made. RLS and quotas do not stop distributed HTTP floods, direct repeated reads of an owner's permitted data, public thumbnail bandwidth abuse, or creation of many legitimate OAuth accounts. Verify Vercel firewall/usage controls, Supabase platform limits and provider-wide spend/capacity alerts separately before launch. Local code does not assert those dashboard settings are enabled. No CAPTCHA or authentication-provider changes were made.

Automated external backups are deferred by the user; do not configure a paid provider. The earlier read-only audit found the live Free project had no project backups. Brevo SMTP was enabled and email auth disabled; SPF/DKIM and delivery were not verified. No claim is made that these infrastructure concerns were fixed by this patch.

Final local checks on 23 October 2026: all 185 tests in 61 Vitest files pass; all 37 affected workspace/AI-usage Playwright checks pass, with the five usage checks rerun after the final wording update. Phone usage disclosure was visually inspected. Lint, TypeScript, whitespace checks and production build pass. npm audit reports zero known advisories. The existing metadataBase build warning remains unrelated to these controls. No complete browser-suite run, physical-device/load test, live provider calls, independent-connection Postgres test or real-account/Storage mutation was performed.

## Hosted rollout — 24 October 2026

User explicitly authorized applying the pending migrations. Confirmed GitHub reports successful Vercel deployment for commit 7c449098aaa3712c5caf30c176c70096c2dcdc93 before cutover. Applied the missing feedback prerequisite (20261018010000) and Popular, atomic allowance, abuse limits and workspace operations (20261023000002–20261023000005) in one transaction through the authenticated dashboard SQL editor. Committed SQL sections were compared against the repository using normalized length/fingerprints and the editor contents were checked before execution. Lock timeout five seconds; statement timeout ninety seconds; schema cache notified on commit.

The hosted Gaze-only constraint and existing portraits already satisfied 20261023000000/000001. Recorded those equivalent migrations without rewriting portraits. Recorded all seven migration versions in supabase_migrations.schema_migrations. Historical hosted versions use different timestamps than the repository; matched existing migrations by name. Do not blindly replay old migrations with db push --include-all.

All nine post-commit checks passed: seven ledger records, ten RLS-enabled new tables, legacy configurable limiter revoked, server-only AI accounting, restricted operation control, twelve enabled write guards, 1 MB WebP bucket bounds, removed client thumbnail write policies, unchanged 52-link/49-tag/one-profile counts. PostgREST public Popular RPC returned 200; anonymous reads of workspace_operations and ai_reservations returned 401. Saved verification image: test-results/supabase-migrations-applied.png (ignored local artifact).

No saved content was deleted, no discovery signals were backfilled, no AI calls or uploads were made and no backup/paid service was configured. Independent-connection contention, real signed-in app/provider/Storage flows and CRON_SECRET configuration remain separate checks. This note updates the earlier local-only status; it does not claim those remaining checks passed.

## Dependency advisories (2026-12-30)

`npm audit` went from 33 advisories to 6. Next moved to 16.4.6 (the patched release on the same minor line); vite, dompurify, semver and the development tools moved within their existing ranges.

- `overrides` in `package.json` lift `css-what` and `parse5` to patched majors beneath `cheerio` only. Remove them once cheerio ships a release that uses patched versions. `lib/link-preview.test.ts` runs the real parser to catch an incompatible override.
- All 6 remaining entries are one package, `domutils` 3.2.2, reported again for each parent up to `open-graph-scraper`. No 3.x fix exists, and cheerio 1.2.0 (the latest) cannot run on 4.x: it calls `domutils.isTag`, which 4.x removed. npm's suggested downgrade of open-graph-scraper to 4.11.0 was not taken.
- **The exposure is real.** `getPreview` parses pages chosen by users. Measured locally: 100 KB of nested `<div>` takes 3 s, almost all in domutils `find()`, and 500 KB takes over 25 s. The parse is synchronous, so the fetch timeout cannot stop it, and the 2 MB cap allows it. Access is limited to signed-in accounts under the preview rate limit, plus the monthly Popular job. It costs server time; it does not expose data. The lasting fix is to stop using cheerio for previews.
