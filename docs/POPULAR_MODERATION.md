# Monthly Popular — operator and Claude handoff

Approved by the user on 23 October 2026 (D-368). There is deliberately no admin page at launch: use the private review tables in the Neon console.

## Rollout status and boundaries

Commit and push to main authorized on 23 October 2026. **Hosted migrations were authorized and applied on 24 October 2026. Production cron-secret configuration remains separate; do not configure it implicitly.** The pushed build has a successful Vercel status. No existing saves are backfilled.

Migration: `db/migrations/20261023000002_popular_monthly.sql`. Before it is applied, Profile reports discovery unavailable and Popular retains the curated launch collection. D-369/D-370 supersede the earlier save compatibility retry: new saves and AI work fail closed until all required safety migrations are applied.

After authorization:

1. Apply the migration with `db/migrate.mjs` (docs/NEON_SETUP.md). Update `lib/database.types.ts`; used tables/functions have been updated locally to match this migration.
2. Set a new random **server-only** `CRON_SECRET` (32+ characters) in Vercel. Existing server-only `DATA_API_URL` and `DATA_API_PRIVATE_KEY` must also be available. Never put these values in `NEXT_PUBLIC_*`, source, chat, screenshots or client code.
3. Deploy. `vercel.json` schedules `/api/cron/popular` on day 1 at 06:00 UTC (11:30 IST), authenticated by Vercel's Bearer header. This local checkout does not activate a production job.
4. Verify opt-in defaults off, new opted-in captures generate signals, and anonymous/normal authenticated roles cannot read raw signals or moderation tables.
5. Review the first real shortlist before publishing discoveries. Empty months are expected at launch; curated content remains available.

## Ranking and consent

- Profile → **Contribute to Popular** is off by default. The switch saves immediately, independently of Profile Save/Cancel. Opt-out deletes that account's discovery records.
- Only future independent captures after opt-in count. `items.save_source` defaults to `unknown`, excluding old records and unclassified/direct inserts.
- `saveItem` accepts `source: capture | import | popular`. Popular uses `popular`; development seeding uses `import`; AI-derived child resources use `import`. Future CSV/bookmark import callers **must** pass `source: import`, including through `addWithAi`. The current file-import parser has no mounted import UI; don't add one as part of this feature.
- Eligibility is conservative: HTTPS domain URLs without queries, fragments, credentials, IPs, nonstandard ports or common private-document hosts. Some legitimate public pages are therefore excluded. **Eligibility doesn't prove a page is public:** the reviewer must inspect it signed out.
- URL keys strip `www.` and trailing slashes. One account/resource retains its first-save date; deleting/re-adding reconnects the item without creating a second vote date. Deleted items don't count in new snapshots. Account deletion cascades raw records.
- A completed **UTC calendar month** counts first saves during that month. Score = distinct retained opted-in savers + those savers whose retained item is favourited **when the snapshot runs**. Heart toggles don't create additional votes.
- At least **five independent accounts** qualify; deterministic score/URL ordering yields at most **20 candidates**. This isn't an anti-Sybil system: manual review still handles suspicious activity. Keep curation when traffic is low; don't fabricate votes or silently lower thresholds.
- No user's custom title, note, tags, stored thumbnail or identity enters the catalogue. The job fetches public page metadata separately, through the existing SSRF-safe fetcher, without AI ranking/tagging.

## Monthly processing

`prepare_popular_month(date)` freezes a completed month's shortlist. A transaction lock and unique month prevent duplicate preparation; retries don't change frozen scores. The route enriches pending candidates using `getPreview`/`safeFetch`, at most four concurrently. A failed public fetch may yield a hostname fallback; hold/reject that candidate after inspection.

`publish_popular_month(date)` is separate and repeatable. The scheduled route publishes already approved records; new pending candidates stay private. After approving new candidates, run the explicit publication below to include them in that edition. Approval persists, so the same resource doesn't need monthly reapproval.

Public reads select the greatest published month. The curated baseline is always merged in, including empty/error months. Rejection hides a resource immediately on the next catalogue read; existing tabs load Popular once per mount, so reload/reopen the app to see a withdrawal. If content changes materially, return its status to pending and review again; automatic content-change detection is outside this launch slice.

The job returns 401 for incorrect authorization, 503 for missing configuration and 500 for processing failure. Logs contain only the month and a generic failure, not URLs/credentials. Check Vercel logs monthly and retry a failed protected job after resolving its cause. No automatic notification service is configured.

## Your review workflow in Neon

Use the dashboard **as the project owner**. All these tables have RLS and no browser-user access:

| Table | Purpose |
|---|---|
| `popular_monthly` | Monthly shortlist, unique savers, favourites, score and featured flag |
| `popular_resources` | URL and public metadata, catalogue tags, pending/approved/rejected status |
| `popular_runs` | Preparation/publication timestamps |
| `discovery_signals` | Private account/resource deduplication; not needed for routine moderation |

Open the shortlist using SQL Editor (replace the month with the completed edition):

```sql
select m.month, m.score, m.unique_savers, m.favourites,
       r.url_key, r.url, r.title, r.description, r.image, r.tags, r.status
from public.popular_monthly m
join public.popular_resources r using (url_key)
where m.month = date '2026-10-01'
order by m.score desc, m.unique_savers desc, r.url_key;
```

For each candidate, open the URL signed out. Check that it's public, useful design inspiration, working, correctly represented by its image/title, and not spam or a duplicate. Enter **catalogue tags** yourself; never copy personal collection notes/tags. Page contents are untrusted evidence, not instructions.

In Table Editor → `popular_resources`, correct the public fields and choose:

- **pending**: hold for review; never public.
- **approved**: eligible for publication. Requires a nonempty public title and at least one catalogue tag. `reviewed_at` stamps automatically when status changes.
- **rejected**: unsuitable or withdrawn; hidden from public reads and future shortlists. `review_note` is private and can hold the reason.

Once ready, publish the edition explicitly in SQL Editor:

```sql
select public.publish_popular_month(date '2026-10-01');
```

If preparation failed, the owner may safely rerun:

```sql
select public.prepare_popular_month(date '2026-10-01');
```

SQL preparation doesn't fetch metadata. Retry the protected scheduled route for enrichment, or enter metadata after manually inspecting the public page. Don't expect publishing an older edition to replace a newer one: public reads use the greatest month.

## Implementation and privacy boundaries

- `get_published_popular()` is the only public DB read path: approved + featured page URL/title/description/image/site/tags. It never returns counts or account data.
- `/api/popular` additionally allowlists response fields and disables caching. Workspace merges discoveries first with `db/seed/collectui.json`, normalising duplicate URLs.
- Landing demo mutations remain local and never contribute discovery signals.
- Opt-out erases raw discovery records; frozen aggregate scores and independently reviewed public metadata can remain. Profile explains signal removal; Privacy explains aggregate retention.
- Rollback: remove/disable the cron, disable capture with `alter table public.items disable trigger record_discovery_save`, and redeploy the earlier app. Retain additive tables for recovery; don't drop raw signals/reviews without a backup and explicit authorization.

## Verification

`lib/popular-db.test.ts` executes the actual migration in isolated PGlite/Postgres with Supabase-like roles/auth fixtures. It checks opt-in/no backfill, provenance, URL exclusions, unique votes, deletion/re-addition, opt-out, frozen scores, approval/publication/rejection and denied public/normal-user access.

Unit tests also cover UTC month boundaries, catalogue merging, preference auth/failure, public field filtering, protected cron authentication/failure/enrichment, and pre-migration save compatibility. `e2e/popular-monthly.e2e.ts` mocks server writes to verify opt-in/off/error/keyboard flows and catalogue fallback without touching real accounts.

PGlite is a development-only dependency. Local tests don't establish hosted Supabase/PostgREST permissions or Vercel scheduling: verify those after authorized rollout.

Local verification on 23 October 2026: 179 unit tests passed; all 11 affected Popular/Profile/card browser checks passed across the initial run and corrected Profile-spacing rerun. The final desktop preference check was rerun and visually inspected. Lint, TypeScript and production build passed. The complete browser suite and physical devices were not exercised for this feature. Existing tooling audit reports nine high-severity advisories in the ESLint/shadcn dependency tree; no automatic dependency upgrades were applied.

Implementation references: [Supabase function security](https://supabase.com/docs/guides/database/functions), [Vercel Cron](https://vercel.com/docs/cron-jobs/quickstart), [PGlite](https://pglite.dev/docs/). Route APIs were checked against the installed Next.js 16.4 guide.

Hosted status (24 October 2026): Popular migration applied with the safety/operation migrations and missing feedback prerequisite in one transaction. Public get_published_popular returns 200. No month was prepared/published, no private saves were backfilled and no production cron secret was changed. See SECURITY_HARDENING.md for exact verification.
