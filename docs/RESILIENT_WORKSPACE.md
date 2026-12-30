# Resilient workspace — D-371

> D-438: Pandora now runs on Neon. Supabase, `SUPABASE_SECRET_KEY` and `supabase/migrations` below describe the earlier rollout; the same rules now live in `db/migrations`. See `NEON_SETUP.md`.

24 October 2026 handoff for Claude and future maintenance.

## Entry and sessions

Completed authenticated accounts entering `/`, `/login` or `/signup` redirect to `/app` in `proxy.ts`. Unfinished onboarding retains account-choice access; private routes retain sign-in protection and their destination. Another browser needs its own login cookies. Sessions are not shared between browsers.

Hosted Supabase Sessions was inspected on 24 October: single-session enforcement off, time-box 0 (never), inactivity timeout 0 (never). Access tokens refresh independently of Google provider-token expiry. Logout, revoked credentials or cleared browser cookies can still end access. No session policy was changed. Reference: https://supabase.com/docs/guides/auth/sessions

## Offline edits and reconnecting

`OfflineSync` owns an IndexedDB queue for verified UUID account IDs; token demos without a real account ID do not persist edits. Title, note, favourite, resource tags, manual connections and deletions enqueue before reporting acceptance. The notice distinguishes queued edits, offline state and syncing. Storage failures keep the form open with an error. Up to 500 edits are retained per account on this browser. Signing into a different account never replays the previous account's queue.

The loaded canvas applies pending edits immediately. Acknowledged edits remain overlaid until the refreshed server library arrives. Cross-tab notifications use BroadcastChannel; missed notifications are recovered from IndexedDB on open/focus. Reconnect retries every 15 seconds while visible, on focus and on the browser online event. A lightweight authenticated revision check also refreshes content changed by another device, within roughly 15 seconds while the tab is visible. This is polling, not character-level collaboration.

The replay RPC serializes through the existing account lock, verifies ownership and preserves database quotas. Each field uses `(edited_at, mutation UUID)` ordering; connection endpoints share one sorted key. Retries are idempotent. Ordinary server/API writes, including AI tags, stamp the same clocks. Older deletes cannot discard newer resource edits. Deleted resources are never recreated by queued edits. Future clocks beyond five minutes and edits older than 30 days are rejected and retained locally with an error; correct device clocks matter. Private history is pruned after 31 days and capped at 20,000 keys/account; resource deletion remains available at that cap.

Queued links use separate localStorage entries scoped to the account and URL (maximum 200). Entries are acknowledged only after successful/duplicate saves, so interrupted requests do not erase the queue. Legacy unscoped queues are deliberately not replayed into a guessed account. Global tag rename/merge requires a connection and retains failed drafts. Provider work, bulk capture and profile/account settings are not offline jobs. A completely offline first page load is not supported; this protects edits to an already loaded workspace, not an offline app-shell cache.

## AI and UI

- Search first checks whether all meaningful concepts can be matched locally. Unknown concepts, exclusions and date/ranking requests continue to semantic AI search.
- Successful semantic answers are cached privately per account, normalized query, library snapshot and UTC day; maximum 100 entries/account with one-day expiry. Changed library input invalidates the key. Local and cache hits do not call the provider or reserve allowance. Concurrent cache misses can still spend separate uses; failed answers are not cached. Cache-write outages do not discard a completed answer.
- Missing server safety configuration, database lease failure and exhausted in-flight leases have separate safe diagnostics. Protection still fails closed; no secrets or prompts enter these diagnostics. Vercel needs `SUPABASE_SECRET_KEY` as a server-only variable. It was added by the user for Production and Preview, followed by a successful redeploy of 7c44909.
- Retag loading state starts outside the React transition so the breathing mark appears immediately. Feedback swaps its form for Sending feedback, then the same mark folds into a check and Feedback sent; failed drafts remain. Reduced motion disables the animation.
- Touch/coarse-pointer graph drags pan; node dragging remains available to fine mouse pointers. Profile dialogs use most of the mobile viewport; other dialogs grow naturally within the larger viewport maximum. Fixed headers/actions and internal scrolling remain intact.

## Database rollout

Apply `20261024000000_search_cache.sql`, `20261024000001_offline_edits.sql`, then `20261024000002_edit_cleanup.sql` before deploying the client. New tables have RLS and no direct client privileges. Only authenticated owned replay and revision reads are exposed; cache writes remain service-only. The cleanup correction skips edge tombstones during resource cascades, preserving deletion at the history cap. No existing saved resources are rewritten by these migrations.

## Checks

Unit/database checks cover atomic stale/duplicate replay, per-field conflicts, ownership, history-cap deletion, private cache permissions, local search and completed cache hits. Browser checks cover offline persistence across fresh tabs/reconnect, retag pending state, feedback pending/success/reduced motion, touch-node panning and modal keyboard/scroll containment. Browser actions are mocked; SQL uses PGlite. Real provider behaviour and independent Postgres connection contention require separate live validation; do not equate a mocked browser response with a real AI call.

Hosted rollout: all three resilience migrations committed on 24 October 2026; all six migration-ledger, table-RLS and function/table privilege checks passed. Final local validation: 197 unit/database tests; 194 passed in the final browser suite, both remaining failures passed in the focused 12-check rerun, three analytics checks skipped; production build/TypeScript pass. Production dependency audit is clean; five development-tool advisories remain outside these nine requests.

24 October production verification: release 068bad7 deployed Ready on pandoragg.vercel.app. With the user-authorized Gmail account, opening the landing URL and a fresh second tab redirected to /app. A real Gemini semantic search returned 18 results; repeating the identical query returned the same 18 results with one cache row and unchanged Gemini checked_at, confirming no second provider call. The second production tab mirrored the query/results. No saved resources were changed for these checks; the Dribbble account was left untouched. Three hosted resilience migrations and six permission checks are complete. Production build, lint and 197 unit/database tests pass; browser outcomes are recorded above.

## D-372 retag follow-up

Retag now uses the same owned operation and cancellation protocol as Add/Search, with its own retag kind and per-resource tab state. Preview and details use the shared RetagButton: a compact 28px control with 16px breathing mark, foreground text and Retagging, click to cancel (D-373 supersedes D-372 sizing). Pending tag inputs and Save are disabled; the cancel control stays enabled until Stop is acknowledged. Responses arriving after an acknowledged Stop are ignored. The replace_operation_tags RPC validates the signed-in owner and running retag under the account lock before delegating to the existing bounded tag replacement. Cancellation before AI settlement releases the use; an already charged answer remains charged. Personal provider billing is external.

Rollout prerequisite: apply supabase/migrations/20261024000003_cancel_retag.sql before running the updated server code against hosted Supabase. This migration preserves Add/Search behavior, data and existing quotas. It has been tested in isolated PGlite; hosted application is pending. Do not mark it applied without verifying the migration ledger and RPC permissions.

Resource and account menus share DropdownMenuContent/DropdownMenuItem. The child radius subtracts the shared 8px padding and 1px border from the panel radius.

D-372 final local verification: all 198 unit/database tests, seven resilience checks and six resource-card browser checks pass, with a focused final appearance rerun. Lint, TypeScript and production build pass; existing metadataBase warning remains. Claude handoff and rollout prerequisite recorded. No hosted SQL was executed; the authenticated in-app browser control is unavailable in the current toolset, and the native app did not expose that Supabase editor. No commit, push or deployment.
