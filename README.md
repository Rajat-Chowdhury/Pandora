# Pandora
This is my design project to help designers organise their design inspirations, component libraries and other tools they find online to go back to whenever they want 

## Docs
- [Requirements](docs/REQUIREMENTS.md): problem, goals, functional and non-functional requirements
- [Features](docs/FEATURES.md): prioritised feature list (P0/P1/P2)
- [Tech stack](docs/TECH_STACK.md): libraries, data model, graph shape
- [Design system](docs/DESIGN_SYSTEM.md): dark Lovable tokens, ASCII language, mesh gradient
- [Motion](docs/MOTION.md): GSAPify reference, GSAP panel entrances and future animation plan
- [Decisions](docs/DECISIONS.md): decision log and open questions
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md): phases with checkpoints
- [AGENTS.md](AGENTS.md): rules for AI agents working in this repo

## PostHog analytics (D-367)

Pandora uses [PostHog project 680816](https://us.posthog.com/project/680816/home) in the US region. Set `NEXT_PUBLIC_POSTHOG_KEY` to its public project ingestion key and `NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com` in `.env.local` and the deployment environment, then rebuild/redeploy. Never use a personal API key. Leave the project key empty to disable analytics.

`instrumentation-client.ts` initializes the browser SDK using the [official Next.js integration](https://posthog.com/tutorials/nextjs-analytics). It captures page views/navigation plus `link_saved` (successful new saves, including Popular and offline catch-up), `search_submitted` (nonempty submitted searches, no text), and `import_completed` (bulk additions with at least one successful new save). Save/import events carry only a count; duplicate/failed saves are excluded. An undo after a successful save does not subtract the event. No server SDK or account identification is installed.

The allowlist in `lib/analytics.ts` excludes internal/demo/callback routes and strips content, referrers, query strings/fragments and identity properties before sending. Autocapture, replay, exceptions, performance collection, surveys, external extensions and remote flags are disabled. A random browser identifier uses localStorage, with no person profiles. DNT/GPC suppress SDK initialization; Privacy provides a persistent SDK opt-out. Browser extensions can block ingestion. Check PostHog's live activity after deploying; local intercepted tests do not prove production ingestion.
