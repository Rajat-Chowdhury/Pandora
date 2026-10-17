# Pandora — Implementation Plan

Each phase ends with a **checkpoint**: a demo, then you approve before the next phase starts. That approval is how we avoid drifting.
Each phase is one PR (or a few small ones) against `main`.

---

## Phase 0: Foundations *(≈ 0.5 day)*
- [x] Scaffold Next.js 16.4 (TS, App Router, Tailwind v4, ESLint) with `create-next-app`
- [x] `shadcn init` (radix-nova); add button, input, dialog, sheet, popover, switch, slider, tooltip, sonner, command
- [x] Tokens from `DESIGN_SYSTEM.md §3` in `globals.css`; Geist, Geist Mono, Fraunces via `next/font`; `/tokens` review page
- [x] `.env.example`; `@supabase/ssr` browser/server clients + session-refresh `proxy.ts`
- [ ] Create the Supabase project and fill `.env.local` (you)
- [x] Vitest + one Playwright smoke test wired into `npm test` (e2e runs on port 3100)
- [ ] Install skills: taste, web-design-guidelines (Q-06)

**Checkpoint 0:** blank dark app runs locally and on a Vercel preview; token page shows every colour and type style.

## Phase 1: Auth + data model *(≈ 1 day)*
- [x] SQL migration: `items`, `tags`, `item_tags`, `item_links`, `waitlist` + RLS + `thumbs` bucket → `supabase/migrations/`
- [x] Sign-in page: Google + magic link (invite-only, no account probing); proxy-protected `/app`; `/auth/callback` handles `code` + `token_hash`
- [x] `waitlist` table with insert-only RLS
- [x] Dashboard setup: migration applied, sign-ups off, owner invited, URLs, Google provider (`docs/SUPABASE_SETUP.md`)
- [ ] Magic-link email template (step 5): **blocked**, because Supabase only allows template edits with custom SMTP (Q-10). Same-browser magic links and Google sign-in both work
- [x] Verified: Google sign-in → `/app`, sign-out, RLS isolation between two users (rolled-back SQL test)
- [x] Landing page shell with waitlist form (gradient + ASCII hero comes in Phase 5)
- [x] Contrast check (all text tokens ≥ 6:1) + keyboard focus ring, covered by an e2e test

**Checkpoint 1:** sign in on phone and laptop; RLS verified (user B can't read user A).
✅ **Closed 2026-10-15** (Google sign-in, sign-out and RLS isolation verified; magic-link template deferred to Q-10)

## Phase 2: Capture *(≈ 2 days)*

### Workspace UI slice (2026-10-15; D-35–D-38)
D-62 verified: lint and TypeScript pass; 21 unit and 12 browser tests pass. Desktop hover/active/menu states visually inspected; mobile and reduced-motion paths pass browser checks.
Latest revision D-62 replaces hover glows with soft translucent fills and active controls with white. Add retains its pastel fill and hover trace. Neutral 1px keyboard outlines replace coral focus glows. Shared shadcn controls and portal menus/panels use the same tokens.
Verified after D-61 (2026-10-16): lint, TypeScript, 21 unit tests and 12 browser tests pass. Shared switches now use the official shadcn Radix state selectors, a light thumb and coral checked track. Browser checks cover both pointer and keyboard toggling, disabled styling, mobile/reduced motion, tab fill matching Add, dock panels and profile spacing. Filter behaviour and curated Popular data remain pending. Common controls should reuse shadcn rather than introducing bespoke widgets.
Latest annotations **D-55–D-61**: no graph-header logo; left-aligned Popular/Your tags selector with Add’s pastel selected fill (Popular means curated resources; its data is pending); frosted dock/top selector/profile/tool panels/menu; dock-width panels via Radix’s anchor-width variable; uniform profile-menu spacing and red Sign out; stable Add fill and quieter ordinary hover; official shadcn Radix switches with coral tracks/light thumbs and a shared focus halo. D-61 fixes incompatible state selectors and restores native disabled styling. Mesh gains gentle GSAP wrapper drift with a Background motion pause switch in Settings and automatic reduced-motion teardown. Preserve the parallel graph implementation now present in `graph-canvas.tsx`/`lib/graph.ts`; these polish changes do not replace it.
Latest annotations **D-49–D-53**: `public/brand.svg` replaces the diamond and graph header text (CSS mask keeps the supplied geometry); Paper Shaders 0.0.81 replaces the CSS-only mesh (`workspace-mesh.tsx`, `lib/workspace-palette.ts`); populated background intensity is 10%. The static shader is lazy, capped at 1.5M pixels and guarded for unavailable WebGL. Add’s double inset edge is removed; only Add fills its coral/pink border once over 800ms and holds until leave, static with reduced motion; other buttons have a faint coral hover glow. Profile is a 44px-high fully rounded pill containing the account avatar (UserRound fallback) and a chevron on the right. All background/branding/button/profile annotations are implemented. Tool switching preserves focus correctly: outside interactions do not steal focus back to the previous tool, while Escape/Close restores the trigger.
Latest interaction revision: **D-44–D-46** adds squircle tokens, a Search button and shared non-modal dock tool panels (`components/dock-panel.tsx`). Add retains all capture logic in `add-dialog.tsx`; only its presentation changes. Search/Filters use the same anchored panel, while Profile/Settings keep dialogs. GSAP 3.15.0 implements the short entrance; [MOTION.md](MOTION.md) records future animation choices and cleanup/reduced-motion requirements. Graph search/filtering remains pending.
Current visual direction **D-43/D-49–D-52** supersedes the colourless workspace. `app/globals.css` owns chrome/fallback colours and shape tokens; `lib/workspace-palette.ts` owns shader colours. The supplied brand icon and pastel Add treatment remain. The mesh dims to 10% when `library.itemCount > 0`; graph implementation should retain this readability behaviour. D-39’s reset-only toolbar remains unchanged.

Verified after D-53: `npm run lint`, `npx tsc --noEmit` and `npm test` pass (16 unit tests, 11 Playwright tests; the parallel manual-tagging change removed the former autotag tests). Desktop and 360px mobile previews inspected at `/tokens#workspace`; keyboard focus, direct tool switching, Add-only one-pass hover, rounded profile pill, reduced motion and unavailable-WebGL fallback pass. The 10% populated glow was visually checked by simulating the populated DOM state; real graph/camera behaviour and authenticated capture are outside this UI verification. Review captures live under `.next/ui-review/` (temporary, ignored). If CSS edits look stale with the Turbopack loader, restart the existing local Next dev server before judging the result.
- [x] Canvas-first shell with bottom dock (Add new, search, Filters, disabled Reset view), top-right profile dropdown, simple Profile/Settings panels and existing Sign out action. D-39 removes zoom +/− and percentage.
- [x] Filters explicitly mark pending functionality; no sample saved nodes. Add now opens the capture dialog added concurrently (`components/add-dialog.tsx`), rather than the original placeholder.
- [x] Shared interactive review surface at `/tokens#workspace`; synthetic email only, sign-out disabled. Protected `/app` supplies the authenticated email and real sign-out action.
- [ ] Wire real graph data, search/filter URL state, zoom and graph/grid feature parity in their phases below. Capture is connected by the parallel Phase 2 work; this UI slice does **not** complete Checkpoint 2 or 3.

Handoff: `components/workspace.tsx` owns layout/panel state; `profile-menu.tsx` uses installed Radix DropdownMenu; `workspace-panels.tsx` owns Filters/Profile/Settings dialogs. The concurrently added `add-dialog.tsx` owns capture. `/app` retains Suspense + server claims checks and now passes a library summary to the workspace. No dependencies or DB schema changed for the UI shell. UI smoke coverage: `e2e/workspace.e2e.ts`. Continue from the existing capture helpers in `lib/`; do not replace in-progress work. Shell smoke checks do not exercise authenticated saving.
- [x] Link preview as a server action (`previewLink`, D-40): `lib/safe-fetch.ts` SSRF guard (private/loopback/link-local/metadata IPs blocked at DNS-connect time, default ports only, redirects re-checked, 5 s, 2 MB) → open-graph-scraper on the HTML; per-user rate limit. **Tests**
- [x] `lib/url.ts` parse + normalise (tracking params, `www.`, twitter→x) + duplicate check, **with tests**
- [x] og:image copied to Storage as 640px WebP via sharp (D-41); placeholder when missing (plain text until the Phase 5 ASCII renderer)
- [x] Add inspiration dialog in the workspace (N / Ctrl/⌘+K): paste → preview → tags + suggestions → note → save
- [x] Tag input: nested paths slugified, autocomplete from existing tags, first tag = colour; root colours assigned in palette order
- [x] `lib/autotag.ts` heuristics + domain dictionary (47 design sources), **with tests**
- [x] Bulk import: pasted URL list, sequential with progress bar, failures listed, optional tags for all
- [x] PWA manifest + icons + `share_target` → `/share` (route, D-42) → `/app?add=…` opens the dialog pre-filled; link survives sign-in. **e2e**
- [ ] Verify install + "Share → Pandora" on your Android phone (Q-11)
- [ ] Bookmarks HTML / CSV import (P1, Phase 6)

**Checkpoint 2:** save 20 real links from your phone and laptop. Review the tag suggestions together, then tune the dictionary.

## Phase 3: Graph view *(≈ 2–3 days)*
- [x] `lib/graph.ts`: rows → `{nodes, links}` (tag tree + membership + manual links), tags/orphans options, neighbours, Fuse search, **with tests**
- [x] Colour assignment (OKLCH palette, depth shading)
- [x] `react-force-graph-2d` (`components/graph-canvas.tsx`) with custom node painting (tag = ring, item = dot), label fade by zoom, forces set before warm-up
- [x] Semantic zoom: dot → thumbnail above zoom 2.4 (Q-09), image cache, lazy load (D-22)
- [x] Hover: neighbour highlight + DOM hover card (thumbnail, title, tags, Open ↗); click pins it
- [ ] Detail panel, Details / Link actions on the card (slice 2)
- [ ] Perf check at 2,000 nodes with thumbnails on
- [x] Search (workspace Search panel → Fuse; matches stay bright, others dim; screen-reader list follows it)
- [ ] Filters panel: toggles, groups, display, forces, all URL-synced via nuqs (slice 2)
- [x] D-39 (Reset view fits all, or the search matches; empty results fit all) — remaining: usable-viewport bounds clear of the dock
- [ ] D-39 rest: wheel zoom; connect the dock’s Reset view to fit all nodes without active search/filter, or centre and fit matching nodes when active. Use usable viewport bounds clear of the dock; handle empty results safely. No +/− buttons or zoom percentage.
- [ ] Keyboard shortcuts + `?` cheatsheet
- [ ] Manual linking from the detail panel ("Link to…" command menu)

**Checkpoint 3:** with your ~20+ real items, try to find 5 specific things in the time limits from G2.

## Phase 4: Grid view + item management *(≈ 1 day)*
- [ ] Card grid sharing the same filtered set
- [ ] Edit item, reorder tags (primary colour), soft-delete with undo
- [ ] Rename/merge tags (P1)
- [ ] JSON export

**Checkpoint 4:** keyboard-only and screen-reader pass on the grid.

Tag guardrails (Q-15, `docs/LLM_TAGGING.md` §4): ship with rename/merge.
- [ ] `lib/tag-guard.ts`: normalise (singular, hyphen-insensitive) + typo match, **with tests**
- [ ] `tag_aliases` table + RLS; merging two tags moves links and records the alias
- [ ] Tag input resolves aliases and offers "Use existing …?" on near-duplicates
- [ ] Tag hygiene panel: suspected duplicate pairs, one-click merge

## Phase 5: Aesthetic layer *(≈ 2 days)*
- [ ] `lib/ascii.ts` renderer (colour-sampled glyphs, breathing animation), **with tests** for the luminance → ramp mapping
- [ ] ASCII shimmer background on graph + grid hover cards (D-22)
- [ ] AV Estiana via `next/font/local` once licensed (Q-08)
- [ ] ASCII empty, loading, success and error states
- [ ] Vivid mesh gradient + grain on landing, onboarding and empty states. Pick the hue from 3 options (Q-07)
- [ ] Landing waitlist form
- [ ] Landing hero
- [ ] Reduced-motion pass

**Checkpoint 5:** design review against `DESIGN_SYSTEM.md` + taste skill + web guidelines.

## Phase 6: Hardening + launch *(≈ 1 day)*
- [ ] Bulk import: bookmarks HTML + CSV (P1)
- [ ] Perf: 2,000 seeded nodes at ≥ 50 fps; Lighthouse a11y ≥ 95
- [ ] Error boundaries, 404/500 pages in ASCII
- [ ] Production deploy

**Checkpoint 6:** v1 shipped.

## Phase 7: AI (bring your own) + link health *(plan: `docs/LLM_TAGGING.md`, D-64–D-69)*

Slice 7a: connect an AI
- [x] `ai_connections` table (provider, AES-GCM-sealed key, key hint, model, status, last error; D-70) + RLS; Settings → "Connect with OpenRouter" / "Disconnect"
- [x] OpenRouter OAuth PKCE: `/ai/connect` → `/ai/callback` (state checked) → exchange code → store key
- [x] Paste-a-key for Gemini, OpenAI, Anthropic (validated by listing models, which is free, before saving)
- [x] `lib/ai.ts`: `listModels` / `complete` / `runAi`; Anthropic SDK for Claude, REST for the rest (D-70); no Pandora key (D-69): returns "not connected" or a typed failure, **with tests** for routing and failure handling
- [x] AI status: connection health in Settings (working / last error, Test, model picker); failed AI actions fall back to manual with a clear message

Slice 7b: auto-tag and auto-add (D-102, D-103, D-104, D-100)
- [ ] Page scrub (headings + main text) on top of the existing preview fetch (shortcut: preview title/description for now)
- [x] Batch prompt: one AI call tags up to 10 links (`lib/ai-tags.ts`)
- [x] Guardrails G1–G5 on every answer, at most 3 new tags per batch, **with tests**
- [x] Paste → tagged and added straight to the canvas, with Undo; manual dialog when no AI is connected
- [x] Whole website → one node per component, linked to a website node (`lib/site-links.ts`, **with tests**)
- [x] Lists: auto-tagged in chunks, one Undo for the batch, "1/20" review pager on the cards
- [x] Offline queue on the device; AI-down links saved untagged and tagged later (`items.needs_tag`, `tagPending`)
- [ ] Examples from recent tagged links in the prompt; `tag_suggestions` log

Slice 7c: smart search + re-tag
- [ ] Smart search: plain-language query → `{tags, words, site, dates}` filter → existing graph search/dimming; falls back to Fuse when no AI
- [ ] Re-tag library: batch suggestions for untagged/older links, review screen, apply selected

Slice 7d: monthly dead-link check (no AI, D-67)
- [ ] `items.health` (`ok` / `dead` / `unknown`) + `checked_at`; scheduled job (Vercel Cron → route with a secret) checks links monthly through `safe-fetch`, re-checks failures after a day
- [ ] Dead only on 404/410 or DNS failure; 401/403/429/timeouts = unknown; **with tests** for the classifier
- [ ] "Dead links" review list with one-click removal (Q-16)

**Checkpoint 7:** connect your AI; tag 20 new links (≥ 80 % kept, ≤ 2 % near-duplicates); find 5 things with smart search; review one month's dead-link list.

---

## Risks

| Risk | Mitigation |
|---|---|
| X/Instagram return no og:image for logged-out fetches | Generated placeholder (D-12); manual upload in P1 |
| Share target is Android-only | Documented (D-06); paste flow kept fast for iOS |
| Metadata endpoint used as an open proxy | Auth required, rate limit, SSRF guard |
| Graph gets unreadable past ~1k nodes | Tag-node toggle, local graph (P1), label fade, search dimming |
| ASCII hover animation costs CPU on big grids | Animate only the hovered card; `requestAnimationFrame` stops on leave |
| Thumbnails on canvas tank fps when zoomed in on dense clusters | Viewport culling, small bitmaps (128 px), cap concurrent loads |
| AV Estiana licence unavailable | Fraunces fallback is already in the font stack |
