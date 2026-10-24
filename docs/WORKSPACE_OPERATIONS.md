# Tab mirroring and stopping work (D-370)

Commit and push to main authorized on 23 October 2026. Hosted migrations were authorized and applied on 24 October 2026; GitHub reports successful Vercel deployment for commit 7c44909. See SECURITY_HARDENING.md for the rollout record and remaining smoke-test boundaries. Read alongside SECURITY_HARDENING.md before rollout.

## Shared state

Same-account tabs on the same browser origin mirror Add drafts/link chips/tags/manual previews, search drafts/submissions/results/result cursor, filters and graph camera. Opening a new tab requests an in-memory snapshot from existing tabs. Concurrent edits converge by a logical clock and sender tie-break: the latest field edit wins. This is not character-level collaborative editing. Closing every tab discards transient drafts. URLs still retain the existing filter persistence.

BroadcastChannel names include the verified account ID. Credentials, keys and tokens are never broadcast or stored with drafts. Successful mutations invalidate other tabs through router refresh; focus refresh catches changes missed while suspended. D-371 adds durable resource-edit replay and cross-device content revision polling; transient drafts/camera remain scoped to this browser origin. See RESILIENT_WORKSPACE.md.

## Stop and Add exclusion

Add, manual metadata preview and AI search carry a client-generated operation UUID. An authenticated server wrapper creates an owned database operation before work. Missing protection fails closed. A private table and account lock prevent concurrent Adds, including Popular saves and offline catch-up. Direct resource inserts cannot bypass a running Add. Server-only insert RPCs whitelist fields and retain the existing database quotas.

The send control becomes a keyboard-accessible Stop button. Stop uses a separate same-origin authenticated HTTP request, so it is not queued behind the pending Next server action. Database tombstones handle Stop arriving before Start. Server workers check cancellation every 750ms and abort supported provider/metadata requests; an insert RPC checks again under the account lock before committing. Stop acknowledgement does not claim to undo already committed resources. A partially saved batch keeps its saved IDs and refreshes the library.

Tabs reconcile operation status every 1.5 seconds while work is active, plus on open/focus. A worker crash can retain the Add lock until its ten-minute expiry. A new Add expires stale locks before starting. Operation history is bounded per account; this is not a job queue or durable draft store.

## Charging

Pandora AI reserves a daily slot before the provider request. Cancellation and successful settlement acquire the same database account lock: Stop first releases the uncharged reservation; successful settlement first keeps the charge. A failed provider call releases its hold. Stopping after the AI response was charged does not refund it, even if later save/repair work is interrupted. An included JSON repair still does not create a second charge. Personal-provider billing is external and can occur even when an HTTP request is aborted.

The daily allowance remains sixty UTC uses, with no per-minute AI search quota. Stop is best effort for remote compute already accepted by a provider; database writes and allowance settlement are fenced independently of network cancellation.

## Rollout and checks

Apply `20261023000005_workspace_operations.sql` only after the pending atomic-allowance and abuse-limit migrations, in a coordinated explicitly authorized release. This code fails closed against a database missing those RPCs. Do not deploy code alone.

Local tests cover ownership, permissions, Add exclusion, Stop-before-start, insert fencing, partial commits, both charge/Stop orderings, abort propagation and cleanup. Real-browser tests cover two-tab late joins, drafts, submissions, filters, camera, refresh invalidation, keyboard Stop and a delayed Add/manual preview/search stopped from the other tab. Browser operations use mocked action responses; SQL tests use one PGlite engine. Independent PostgreSQL-connection contention, real provider abort behavior and authenticated hosted end-to-end flows remain staging gates. No paid services or backups were added.
