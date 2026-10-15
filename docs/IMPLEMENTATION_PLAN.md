# DesignKit — Implementation Plan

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
Latest visual revision: **D-40** supersedes the colourless workspace. `app/globals.css` owns all five workspace colour tokens, static gradient wash, tinted mark and pastel Add treatment. The wash dims to 25% when `library.itemCount > 0`; graph implementation should retain this readability behaviour. D-39’s reset-only toolbar remains unchanged.
- [x] Canvas-first shell with bottom dock (Add new, search, Filters, disabled Reset view), top-right profile dropdown, simple Profile/Settings panels and existing Sign out action. D-39 removes zoom +/− and percentage.
- [x] Filters explicitly mark pending functionality; no sample saved nodes. Add now opens the capture dialog added concurrently (`components/add-dialog.tsx`), rather than the original placeholder.
- [x] Shared interactive review surface at `/tokens#workspace`; synthetic email only, sign-out disabled. Protected `/app` supplies the authenticated email and real sign-out action.
- [ ] Wire capture, real graph data, search/filter URL state, zoom and graph/grid feature parity in their phases below. This UI slice does **not** complete Checkpoint 2 or 3.

Handoff: `components/workspace.tsx` owns layout/panel state; `profile-menu.tsx` uses installed Radix DropdownMenu; `workspace-panels.tsx` owns Filters/Profile/Settings dialogs. The concurrently added `add-dialog.tsx` owns capture. `/app` retains Suspense + server claims checks and now passes a library summary to the workspace. No dependencies or DB schema changed for the UI shell. UI smoke coverage: `e2e/workspace.e2e.ts`. Continue from the existing capture helpers in `lib/`; do not replace in-progress work. Shell smoke checks do not exercise authenticated saving.
- [x] Link preview as a server action (`previewLink`, D-40): `lib/safe-fetch.ts` SSRF guard (private/loopback/link-local/metadata IPs blocked at DNS-connect time, default ports only, redirects re-checked, 5 s, 2 MB) → open-graph-scraper on the HTML; per-user rate limit. **Tests**
- [x] `lib/url.ts` parse + normalise (tracking params, `www.`, twitter→x) + duplicate check, **with tests**
- [x] og:image copied to Storage as 640px WebP via sharp (D-41); placeholder when missing (plain text until the Phase 5 ASCII renderer)
- [x] Add inspiration dialog in the workspace (N / Ctrl/⌘+K): paste → preview → tags + suggestions → note → save
- [x] Tag input: nested paths slugified, autocomplete from existing tags, first tag = colour; root colours assigned in palette order
- [x] `lib/autotag.ts` heuristics + domain dictionary (47 design sources), **with tests**
- [x] Bulk import: pasted URL list, sequential with progress bar, failures listed, optional tags for all
- [x] PWA manifest + icons + `share_target` → `/share` (route, D-42) → `/app?add=…` opens the dialog pre-filled; link survives sign-in. **e2e**
- [ ] Verify install + "Share → DesignKit" on your Android phone (Q-11)
- [ ] Bookmarks HTML / CSV import (P1, Phase 6)

**Checkpoint 2:** save 20 real links from your phone and laptop. Review the tag suggestions together, then tune the dictionary.

## Phase 3: Graph view *(≈ 2–3 days)*
- [ ] `lib/graph.ts`: rows → `{nodes, links}` (tag tree + membership + manual links), **with tests**
- [ ] Colour assignment (OKLCH palette, depth shading)
- [ ] `react-force-graph-2d` with custom node painting (tag = ring, item = dot), label fade by zoom
- [ ] Semantic zoom: dot → thumbnail above the threshold, viewport-culled, bitmap cache (D-22)
- [ ] Hover: neighbour highlight + DOM hover card (thumbnail, Go ↗ / Details / Link). Click: detail panel
- [ ] Perf check at 2,000 nodes with thumbnails on
- [ ] Filters panel: search, toggles, groups, display, forces, all URL-synced via nuqs
- [ ] D-39: wheel zoom; connect the dock’s Reset view to fit all nodes without active search/filter, or centre and fit matching nodes when active. Use usable viewport bounds clear of the dock; handle empty results safely. No +/− buttons or zoom percentage.
- [ ] Keyboard shortcuts + `?` cheatsheet
- [ ] Manual linking from the detail panel ("Link to…" command menu)

**Checkpoint 3:** with your ~20+ real items, try to find 5 specific things in the time limits from G2.

## Phase 4: Grid view + item management *(≈ 1 day)*
- [ ] Card grid sharing the same filtered set
- [ ] Edit item, reorder tags (primary colour), soft-delete with undo
- [ ] Rename/merge tags (P1)
- [ ] JSON export

**Checkpoint 4:** keyboard-only and screen-reader pass on the grid.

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
