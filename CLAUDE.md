@AGENTS.md

Read [D-371 resilient workspace](docs/RESILIENT_WORKSPACE.md) for the nine-task update: session-aware entry, offline queue and conflict clocks, search caching, feedback/retag loading, touch panning and modal sizing. Preserve account isolation, timestamp ordering and fail-closed AI protection when editing these paths.

Read [tab mirroring and Stop semantics](docs/WORKSPACE_OPERATIONS.md) before changing workspace state, Add/search cancellation or AI charging (D-370). The operation and D-369 migrations were authorized and applied on 24 October 2026; see the security handoff for verification and remaining live smoke tests.

Read [the security hardening handoff](docs/SECURITY_HARDENING.md) before changing quotas, rate limits, AI usage or uploads (D-369). Hosted migrations are applied as of 24 October 2026; keep future rollout coordinated and explicitly authorized.

Read [the monthly Popular handoff](docs/POPULAR_MODERATION.md) before touching discovery, ranking, moderation or publication (D-368). The hosted migration is applied; production cron-secret configuration remains separate. Do not configure secrets implicitly.

24 October D-371 completion: session-aware completed-account entry, conservative local-first search with private completed-answer caching, account-scoped durable resource-edit replay, per-field conflict clocks, cross-device revision polling, retag/feedback breathing states, phone panning and roomier mobile dialogs are implemented. Three resilience migrations applied to hosted Supabase; six ledger/RLS/privilege checks passed. Hosted Sessions inspected: single-session off, time-box and inactivity both never. 197 unit/database tests pass. Final 199-browser run: 194 passed, two failures subsequently passed in a 12-check focused rerun after stabilizing empty-queue graph identities; three analytics checks skipped without POSTHOG_TEST_KEY. Final production build and TypeScript pass; lint verification recorded with the release. Production dependencies have zero audit advisories; five development-tool advisories (shadcn and transitive dependencies) remain separate maintenance. See docs/RESILIENT_WORKSPACE.md for exact semantics and limits.
