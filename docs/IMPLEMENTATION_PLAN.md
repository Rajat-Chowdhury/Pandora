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
- [ ] Magic-link email template (step 5), then verify a cross-device magic link
- [x] Verified: Google sign-in → `/app`, sign-out, RLS isolation between two users (rolled-back SQL test)
- [x] Landing page shell with waitlist form (gradient + ASCII hero comes in Phase 5)
- [x] Contrast check (all text tokens ≥ 6:1) + keyboard focus ring, covered by an e2e test

**Checkpoint 1:** sign in on phone and laptop; RLS verified (user B can't read user A).

## Phase 2: Capture *(≈ 2 days)*
- [ ] `POST /api/metadata`: open-graph-scraper, SSRF guard (block private, loopback and link-local IPs; http/https only; 5 s timeout; 2 MB cap), rate limit
- [ ] `lib/url.ts` normalise + duplicate check, **with tests**
- [ ] Copy og:image to Storage as WebP; fall back to the generated placeholder (`lib/ascii.ts` placeholder mode)
- [ ] Add dialog (⌘K / `N`): paste → preview → tags → save
- [ ] Tag input: nested paths, autocomplete from existing tags
- [ ] `lib/autotag.ts` heuristics + domain dictionary (~40 design sources), **with tests**
- [ ] Bulk import: pasted URL list with a progress toast and a failures list
- [ ] PWA manifest + `share_target` → `/share` → opens the Add dialog pre-filled

**Checkpoint 2:** save 20 real links from your phone and laptop. Review the tag suggestions together, then tune the dictionary.

## Phase 3: Graph view *(≈ 2–3 days)*
- [ ] `lib/graph.ts`: rows → `{nodes, links}` (tag tree + membership + manual links), **with tests**
- [ ] Colour assignment (OKLCH palette, depth shading)
- [ ] `react-force-graph-2d` with custom node painting (tag = ring, item = dot), label fade by zoom
- [ ] Semantic zoom: dot → thumbnail above the threshold, viewport-culled, bitmap cache (D-22)
- [ ] Hover: neighbour highlight + DOM hover card (thumbnail, Go ↗ / Details / Link). Click: detail panel
- [ ] Perf check at 2,000 nodes with thumbnails on
- [ ] Filters panel: search, toggles, groups, display, forces, all URL-synced via nuqs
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
