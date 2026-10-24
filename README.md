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

The allowlist in `lib/analytics.ts` excludes internal/demo/callback routes and strips content, referrers, query strings/fragments and identity properties before sending. Localhost, `.localhost`, IPv4 loopback, IPv6 loopback and `0.0.0.0` never initialize the SDK or emit events (D-378). Interaction autocapture, replay, console/network details, performance collection, surveys, external extensions and remote flags remain disabled. A random browser identifier uses localStorage, with no person profiles. DNT/GPC suppress SDK initialization; Privacy provides a persistent SDK opt-out. Browser extensions can block ingestion. Check PostHog's live activity after deploying; local intercepted tests do not prove production ingestion.

Browser errors and unhandled promise rejections, plus Next.js error boundaries, use `captureError`: it creates a redacted Error before passing anything to the SDK. Only standard error types and same-origin `/_next/static/` bundle filenames/line/column locations survive; messages, custom error names, function names, source context and arbitrary properties do not. The outgoing `$exception` allowlist repeats this protection. Built-in exception autocapture stays off so raw errors cannot bypass pre-SDK redaction. No server SDK, source-map upload or historical event deletion is included. Existing localhost events stay in PostHog; this prevents new ones after deployment. Sources: [Next.js error tracking](https://posthog.com/docs/error-tracking/installation/nextjs), [exception event schema](https://posthog.com/docs/error-tracking/capture).

Analytics browser checks use a test-only `pandora.test` hostname mapped to 127.0.0.1 in Chromium, keeping localhost excluded in application code. Set `POSTHOG_TEST_KEY=phc_test` for a fresh Playwright server, or match the existing server's key when reusing it; run `npx playwright test e2e/analytics.e2e.ts`. To check the production build independently, run `npm run build`, start `npx next start -p 3101`, and set `POSTHOG_TEST_PORT=3101` with the key baked into that build before running the same tests. All PostHog requests are intercepted; no test errors reach the live project.
