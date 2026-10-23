@AGENTS.md

Read [tab mirroring and Stop semantics](docs/WORKSPACE_OPERATIONS.md) before changing workspace state, Add/search cancellation or AI charging (D-370). The new operation migration is pending and requires a coordinated authorized release with D-369.

Read [the security hardening handoff](docs/SECURITY_HARDENING.md) before changing quotas, rate limits, AI usage or uploads (D-369). Local migrations are not applied to production; keep rollout coordinated and explicitly authorized.

Read [the monthly Popular handoff](docs/POPULAR_MODERATION.md) before touching discovery, ranking, moderation or publication (D-368). Commit/push to main is authorized; the hosted migration and production secrets remain pending. Do not apply them implicitly.
