Latest D-91 verified: three independently blurred SVG waves restore coral/pink/blue mesh colours with different rhythms and no lateral movement. Live canvas confirms three changing paths, fixed transforms and 22px blur; one-second entrance remains. Lint, TypeScript, 49 unit tests and 17 browser tests pass. No saved graph records changed.

Latest D-88/D-89 verified: blurred SVG peak-height motion replaces lateral shader/mask drift. Search card keeps its entrance; glow waits 1s then rises/fades, with immediate retreat start. Lint, TypeScript, 44 unit and 17 browser tests pass. Live signed-in canvas showed opacity 0 immediately with 1s delay, settled opacity .9, and path samples with identical X positions and changing Y values. No saved records changed.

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
D-87 verified: lint and TypeScript pass; 44 unit and 17 browser tests pass, including a regression that typing cannot reset the field transform. Live populated graph checked: typing preserved continuous transform progression (scale 1.1937 → 1.1929 without returning to the initial 1.2), shoreline mask position progressed, and the navy patch/drop shadow are gone. Test search text was cleared afterwards; no library records changed.
Latest D-87: fix keystroke flicker by removing busy from WorkspaceMesh GSAP effect dependencies (Paper setSpeed preserves its clock). Keep a .12 idle flow/.65 busy flow, remove the navy patch and dock drop shadow, and add a soft continuous SVG shoreline mask whose position gently oscillates. Empty mesh and motion preferences are preserved.
D-83–D-86 verified: lint and TypeScript pass; 44 unit and 16 browser tests pass. Held preview requests prove loading starts/clears; shore entry/retreat and reduced-motion paths pass. A real Popular preview was measured at 288px and inside canvas bounds. Live signed-in graph visually confirms the connected blue/cyan field and gradual shoreline entrance (initial opacity .01/78px offset → settled). No library records were created or edited for these checks.
Latest D-86: outer glow layer remains mounted for shoreline-style entry/retreat (80px rise, 900ms opacity/1400ms transform). Shader remains conditional on activity; idle has no shader. Motion preferences disable both CSS reveal and D-85 shader/GSAP motion.
Latest D-85: continuous vertical glow fade removes the gap behind the dock. Installed Paper MeshGradient supplies natural waves at speed .65 only while real canvas work is pending (Add preview/save/import/AI, Popular load/save, deferred local search). AddDialog reports pending state; Workspace preserves the glow if a request outlives its panel. Open idle tools keep a static field. Live reduced-motion changes and Background motion off stop all motion; shader is capped at 400k pixels.
Latest D-83/D-84: remove ASCII layer/asset; dock glow uses a smooth blue/cyan Paper palette with no grain, stronger bottom light and existing motion preferences. Preview cards grow from 240px to 288px with 12px padding, canvas position clamping and overflow scrolling.
D-76/D-79/D-80/D-81/D-82 verified: lint and TypeScript pass; 44 unit and 15 browser tests pass. Central link input checked on desktop/360px mobile; invalid input is blocked, repeated valid submissions prefill capture without navigation, Escape restores input focus. Accent matches between selected tabs and checked switches. ASCII stays untransformed while the shader field moves; reduced motion/pause still apply. Toolbar divider removed and verified absent in the browser. Populated visuals use a simulated presentation; live account export remains unchecked.
Latest D-82: remove the Filters/Reset divider.
Latest D-81: ref/GSAP tween now targets `data-mesh-field` only. ASCII is a stationary sibling using backdrop brightness to reveal moving light. Empty composer D-79 is implemented with the existing capture path.
Latest D-79: empty personal graph shows a central link composer. Workspace remounts AddDialog with a draft URL on submission; AddDialog reuses its preview/tag/save path without share-route navigation. Popular’s concurrent read-only graph remains intact. D-77/D-78 identify UI polish/export, and D-80 identifies ASCII wash; D-73/D-74/D-75 identify parallel Popular/AI/tag decisions.
Latest D-76: shared `--control-accent` pastel peach/lilac gradient restores colour to checked controls and selected tag tabs. Dark text/thumbs keep contrast; active tab hover keeps the same gradient, while open Search/Profile buttons remain grey.
Latest D-80: activity wash is brighter (55%, 280px) with a separate crisp +/:/. ASCII mask. WorkspaceMesh moves shader and texture together; only the shader field blurs. Preserve the uneven fade, empty-state appearance, dark populated idle state and all motion preferences.
D-77/D-78 verified: lint and TypeScript pass; 33 unit and 14 browser tests pass. Export tests cover serialization, CSV formula/quote handling, pagination, signed-out/invalid-format responses, three download filenames and retry after failure. Desktop/mobile UI inspected; downloads use mocked payloads in browser checks, so an authenticated live-library export remains a manual check. No saved data was changed.
Latest D-77/D-78: quieter uneven mesh (28%, 250px) drifts over 6 seconds, with existing pause/reduced-motion handling. Grey open/selected states remain stable on hover. Focus no longer outlines Radix containers; inputs/menus use their own focus treatment. Profile → Export graph opens a shadcn dialog with JSON/CSV/Markdown downloads via authenticated `/api/export`. `lib/export.ts` serializes graph records and paginates past row limits; CSV protects spreadsheet formulas, Markdown escapes HTML. No AI/account secrets or thumbnail binaries are exported. Buffered export is intended for current library sizes; stream for ~100k+ records. Concurrent edits during pagination are not a transactional snapshot.
D-72 verified: lint and TypeScript pass; 29 unit and 13 browser tests pass. Cropped mesh visually checked on desktop and 360px mobile with a simulated populated presentation; saved library data was not changed.
Latest D-72: replace D-71’s orange radial dock halo with the same Paper mesh/palette as the empty state, cropped, blurred and vertically faded behind the dock. Reuse WorkspaceMesh; mount in populated libraries only during Add/Search. Preserve flat dark idle state and motion preferences.
D-71 verified: lint and TypeScript pass; 29 unit and 13 browser tests pass. Desktop/mobile dark-canvas and dock-glow styling visually checked with a simulated populated presentation; no saved library records were changed. The Web Interface Guidelines review found no new issues in this slice.
Latest D-71: populated libraries no longer mount WorkspaceMesh and use a darker flat token. A CSS radial coral glow sits behind the dock only while Add/Search is open, with a reduced-motion override. Empty-state mesh stays unchanged. The browser presentation check simulates the populated data attribute without modifying a user library; authenticated capture/graph behaviour is outside this visual check.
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
- [x] Bookmarks HTML / CSV import (D-148)

**Checkpoint 2:** save 20 real links from your phone and laptop. Review the tag suggestions together, then tune the dictionary.

## Phase 3: Graph view *(≈ 2–3 days)*
- [x] `lib/graph.ts`: rows → `{nodes, links}` (tag tree + membership + manual links), tags/orphans options, neighbours, Fuse search, **with tests**
- [x] Colour assignment (OKLCH palette, depth shading)
- [x] `react-force-graph-2d` (`components/graph-canvas.tsx`) with custom node painting (tag = ring, item = dot), label fade by zoom, forces set before warm-up
- [x] Semantic zoom: dot → thumbnail above zoom 2.4 (Q-09), image cache, lazy load (D-22)
- [x] Hover: neighbour highlight + DOM hover card (thumbnail, title, tags, Open ↗); click pins it
- [x] Detail panel, Details / Delete on the card (D-109)
- [x] Perf check at 2,000 nodes with thumbnails on (D-145: 126 fps in production)
- [x] Search (workspace Search panel → Fuse; matches stay bright, others dim; screen-reader list follows it)
- [x] Filters panel: toggles, views, groups, forces, URL-synced via nuqs (D-109)
- [x] D-39 (Reset view fits all, or the search matches; empty results fit all) — remaining: usable-viewport bounds clear of the dock
- [x] D-39 rest (wheel zoom is native; Reset view fits all, or the search/filter matches, empty results fit all): wheel zoom; connect the dock’s Reset view to fit all nodes without active search/filter, or centre and fit matching nodes when active. Use usable viewport bounds clear of the dock; handle empty results safely. No +/− buttons or zoom percentage.
- [x] Keyboard shortcuts + `?` cheatsheet
- [x] Manual linking from the detail panel ("Link to…" command menu)

**Checkpoint 3:** with your ~20+ real items, try to find 5 specific things in the time limits from G2.

## Phase 4: Grid view + item management *(≈ 1 day)*
- [x] Card grid sharing the same filtered set (D-146)
- [x] Edit item (detail panel), reorder tags (primary colour), soft-delete with undo (D-125, D-146)
- [x] Rename/merge tags (D-147)
- [x] JSON export (with CSV and Markdown)

**Checkpoint 4:** keyboard-only and screen-reader pass on the grid.

Tag guardrails (Q-15, `docs/LLM_TAGGING.md` §4): ship with rename/merge.
- [x] Normalise + typo match, **with tests** (in `lib/tags.ts`: `canonicalTag`, D-75)
- [x] `tag_aliases` table + RLS; merging two tags moves links and records the alias (D-147)
- [x] Saves resolve aliases; the tag field folds near-duplicates and says so (D-75, D-147)
- [x] Tag hygiene panel: suspected duplicate pairs, one-click merge (D-147)

## Phase 5: Aesthetic layer *(≈ 2 days)*
- [ ] `lib/ascii.ts` renderer (colour-sampled glyphs, breathing animation), **with tests** for the luminance → ramp mapping
- [ ] ASCII shimmer background on graph + grid hover cards (D-22)
- [ ] AV Estiana via `next/font/local` once licensed (Q-08)
- [ ] ASCII empty, loading, success and error states
- [ ] Vivid mesh gradient + grain on landing, onboarding and empty states. Pick the hue from 3 options (Q-07)
- [x] ~~Landing waitlist form~~ removed: open sign-up (D-195)
- [x] Email + password sign-up with code verification, password reset, magic link removed (D-195)
- [x] First-run onboarding: name + DiceBear picture, AI, interests → starter tags, share (D-196)
- [ ] Custom SMTP and email templates with `{{ .Token }}` (Q-10, user, dashboard): `docs/SUPABASE_SETUP.md` §7
- [x] Landing hero and product imagery (D-191)
- [ ] Reduced-motion pass

**Checkpoint 5:** design review against `DESIGN_SYSTEM.md` + taste skill + web guidelines.

## Phase 6: Hardening + launch *(≈ 1 day)*
- [x] Bulk import: bookmarks HTML + CSV (D-148)
- [x] Perf: 2,000 nodes at 126 fps (D-145); Lighthouse a11y 95–100 (D-149)
- [x] Error boundaries, 404/500 pages in ASCII (D-149)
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
- [x] Page scrub (headings + main text) on top of the existing preview fetch (D-105)
- [x] Batch prompt: one AI call tags up to 10 links (`lib/ai-tags.ts`)
- [x] Guardrails G1–G5 on every answer, at most 3 new tags per batch, **with tests**
- [x] Paste → tagged and added straight to the canvas, with Undo; manual dialog when no AI is connected
- [x] Whole website → one node per component, linked to a website node (`lib/site-links.ts`, **with tests**)
- [x] Lists: auto-tagged in chunks, one Undo for the batch, "1/20" review pager on the cards
- [x] Offline queue on the device; AI-down links saved untagged and tagged later (`items.needs_tag`, `tagPending`)
- [x] Examples from recent tagged links in the prompt; `tag_suggestions` log (D-105)

Slice 7c: smart search + re-tag
- [x] Smart search on Enter / "Ask your AI": plain-language query → `{tags, words, site, dates}` filter → graph dimming; Fuse otherwise (D-107)
- [x] Re-tag library: tag all untagged links, one Undo, review pager (D-108)

Slice 7d: monthly dead-link check (no AI, D-67)
- [x] `items.health` (`ok` / `suspect` / `dead` / `unknown`) + `checked_at`; checked monthly when you open the app through `safe-fetch`, failures re-checked after a day (D-106)
- [x] Dead only on 404/410 or DNS failure; 401/403/429/timeouts = unknown; **with tests** for the classifier
- [x] "Dead links" view in Filters with Remove all (Q-16)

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

Latest D-92 verified: dock glow entrance delay shortened from 1s to 400ms. Focused Playwright timing/retreat/reduced-motion regression passes. Layer motion and fade/rise durations remain unchanged.

D-110/D-111 verified (2026-10-17): bottom glow follows pending canvas work only; idle open Search/Add have no glow, search settles and clears it, capture requests report loading, sync clears in finally. Provider and model pickers now share the generated shadcn/Radix Select with dark workspace-menu styling. Live signed-in dropdown visually checked; Search idle reads loading=false/glow=0. Keyboard selection/Escape/focus return pass. Lint, TypeScript, 59 unit and 18 browser tests pass. Filter assertions now reflect D-109 working controls, and width checks await completed panel layout. Paid AI requests and credential submission were not exercised.

D-122–D-128 verified (2026-10-17): empty composer is one round row; Forces use default-closed shadcn Advanced with keyboard/reset/value retention; Add/Search use matching round bars with horizontal width/opacity motion only, common 58px baseline, compact AI tooltip (CloudAlert when unavailable), inline #tag/path insertion, no search hover fill, and Filters within Search preserving query/Escape focus. Node cards remove More details and hide footer while editing; icon Delete defers commit 10s for exact Undo, restores on failure and cancels on page exit. Timer commit/cancel and hashtag/URL-fragment logic have unit tests. Lint, TypeScript, 64 unit and 23 browser tests pass. Empty/Add/Search and nested Filters visually checked. No real saved-link deletion or paid AI call was exercised. Offline tagged drafts remain open until online; reloading before delete commit cancels it.

D-129/D-130 verified (2026-10-17): tag button toggles an expanded row beneath the unchanged Add draft; existing tag suggestions and new paths commit canonical coloured chips on Enter without submitting. Chips survive toggling and are passed to existing add/save paths. Unavailable-AI popover includes Enable AI in Settings and preserves the draft when reopened. Demo tag fixtures live only on /tokens. Lint and TypeScript pass; full suite passed 64 unit + 24 browser tests, followed by focused keyboard/mobile/status/draft-preservation checks after final tweaks. Expanded state visually inspected. No AI credentials entered or paid requests made.

Spacing fixes verified (2026-10-17): Add/Search composers use 8px padding with 40px controls, retaining their 58px height. Live Add measurements show equal 9px outer-edge insets (including the border) on all four sides. Node preview uses flex gap so its hidden edit-mode footer leaves no extra bottom spacing. Lint and TypeScript pass; full smoke suite was not rerun for these spacing-only changes.

2026-10-18 UI fixes: neutral hover/pressed overrides now target only ghost/outline/secondary variants, preserving primary and destructive colours. Composer tag input uses the existing slotted-field focus treatment. Search panels render inside the shared dock shell again (live: centred 672px width, 58px height, 24px bottom inset), while empty-canvas settings remain available. Lint/TypeScript and three focused hover/keyboard/tag-focus tests pass. An older tag-mode smoke expects an Add new dock on the now-persistent empty composer and fails before interacting; broader smoke coverage needs that fixture updated.

D-132 verified (2026-10-18): populated dock shows Search directly, with icon Add and existing Filters/AI/Fit controls. Live desktop checked; focused Playwright passes direct entry, query retention through Filters, Escape clear, slash focus and 360px layout with reduced motion. Lint/TypeScript pass. No paid AI search exercised.

D-133 verified (2026-10-18): provider and API-key fields have matching top edges/heights; dock is fully rounded, with a muted grey Search fill that stays steady on hover. Live dock visually checked. Focused Playwright alignment/fill/radius regression, lint and TypeScript pass. No credentials entered; full suite not rerun.

D-134 verified (2026-10-18): offline notice replaces the populated dock AI icon, opens Settings, dismisses to search focus and stays dismissed while typing. Status starts unresolved to avoid a false offline flash; ready resets dismissal for later outages. Notice shares dock background/20px blur and border, with 6px padding on all sides. Live glass and 80ms transition computed styles verified. Lint, TypeScript and three focused browser checks pass. Real connected-provider outage/recovery and paid calls were not exercised; no background polling added.

D-143/D-144 verified (2026-10-18): tag divider clears button bottoms by 8px, text has 12px upper padding and divider side insets are 8px. Radix content expands/collapses smoothly and suggestions remain clickable after motion; reduced motion skips animations. Shared squircle curve computes to superellipse(1.6), with round composer controls preserved. Live preview checked; lint, TypeScript and three focused keyboard/suggestion/motion tests pass. Full suite not rerun. CSS corner model reference: https://drafts.csswg.org/css-borders-4/#corner-shape .

D-143 follow-up (2026-10-18): collapse now shares expansion's 220ms ease-out timing. Composer corners transition between their actual collapsed 29px and expanded 28px radii, avoiding an immediate switch to the oversized pill radius. Focused Playwright proves an intermediate collapse height and immediate reduced-motion behavior; both pass. Lint and TypeScript pass.

D-143 corner correction (2026-10-18): keep the Add composer at a fixed 28px radius in both states and remove radius interpolation; animate only tag content height/opacity. Refreshing stale dev CSS confirmed 28px closed/open with 9px top/right button insets. Expansion regression now samples intermediate heights as well as collapse, at frame-sized intervals. Live expanded preview checked; lint/TypeScript pass.

Settings loading fix (2026-10-18): pending and loaded AI sections reserve the same minimum space (320px desktop, 384px narrow layouts), preventing the initial small dialog from jumping when connection details arrive. Pending section announces busy status. Delayed-server-action Playwright checks prove identical dialog height/top before and after loading at 1280px and 360px. Both pass, along with lint and TypeScript. Connected-provider states were not exercised.

D-145 verified (2026-10-18): removed populated-dock result counts. Settled empty queries show the shared glass notice with X; dismissal returns search focus, new queries can show it again and clearing hides it. Graph matching remains unchanged. Focused Playwright no-count/empty-result/debounce/dismissal/rearm/clear test passes. Lint passes; Next route types regenerated after a removed development route, and TypeScript passes. Full suite not rerun.

D-151/D-152 verified (2026-10-18): graph is the only rendered layout, including old grid URLs. Search pager selects first result, previous/next and arrow keys focus cards, endpoints disable, new queries reset and empty/cleared queries hide it. Graph focus requests are consumed once per ID; cards reserve dock space. Focused paging/search/no-results tests pass, including 360px bounds. Manual max zoom is 12x, search framing cap unchanged. TypeScript passes; lint has zero errors and two pre-existing warnings in lib/import-files.ts. Live personal canvas confirmed graph-only; full suite not rerun.

D-153/D-154 verified (2026-10-18): populated processing aura reuses WorkspaceMesh in a radial-faded layer centred behind the dock, replacing SVG waves and screen-edge fill. Idle panel opening does not glow, settled search clears it, and reduced motion retains a still mesh. Loose inspirations target the tagged cluster's outer rim, not its centre; manually linked untagged items, hidden tags, all-loose libraries and visibility behavior have pure force tests. Lint/TypeScript pass; 12 graph/force unit tests and three focused browser checks pass. Live personal graph/mesh positioning inspected. Full suite not rerun.

D-155 verified (2026-10-18): processing mesh now follows the toolbar with 18px uniform extension and 10px blur, no ellipse mask or wide percentage spread. Focused loading-only/position/reduced-motion check passes; lint/TypeScript pass. Search behavior unchanged: local matching waits 1000ms after the last edit, clearing is immediate, Enter requests AI only when connected. Query/deferred-query mismatch marks pending work during the typing pause, explaining the aura on keystrokes. Full suite not rerun.

D-155 opacity adjustment (2026-10-18): user requested half-strength processing halo; active opacity reduced from 0.9 to 0.45. Focused loading visibility browser check passes. Full suite not rerun.

D-156 verified (2026-10-18): removed paperclip, hidden bookmark/CSV picker and local file handler from Add; pasted links and descriptive context still use existing capture paths. Prompt now asks users to be as descriptive as possible. Lint, TypeScript and focused Add/tag keyboard smoke pass. No external capture requests exercised; full suite not rerun.

D-158 feedback (2026-10-18): profile menu opens the shared dialog with a 2,000-character feedback form. Authenticated server action trims/validates, ignores client ownership, rate-limits and reports failures without losing drafts. Insert-only RLS migration and database types added. Lint and TypeScript pass; 81 unit tests and mobile/reduced-motion feedback keyboard/failure/focus smoke pass. No production feedback inserted. Migration remains unapplied because no admin connector or linked CLI credentials are available; see SUPABASE_SETUP.md. Full browser suite not rerun.

D-160 implementation (2026-10-18): shared colour-sampled ASCII renderer, authenticated own-thumbnail sampling route with size/time limits and caching, DOM preview loading/error fallback and semantic-zoom canvas fallback. Full images continue loading in parallel. Six focused unit checks (including real Sharp output and endpoint authorization) and reduced-motion graph-card smoke pass; TypeScript passes. Samples generated for user visual review. Full browser suite and production deployment not checked.

D-161 (2026-10-18): eight original animal/organic/abstract/text ASCII silhouettes selected deterministically per inspiration, with sampled content palette retained. Canvas, grid/details and shared card fallbacks pass item identity; stored paths seed both neutral and coloured versions consistently. Seven renderer/route checks pass and a sample sheet is generated for visual review.

D-162 (2026-10-18): mixed glyph ramps, seeded curved relief and terrain variants, 60×38 output and exact sampled background colour. Portfolio live visual/local dither and three supplied X posts inspected; sample sheet rendered for visual review. Eight focused renderer/route tests pass; lint/TypeScript checked. No animation loop added; full browser suite not rerun.

D-162 visual approval and contrast adjustment (2026-10-18): user approved the ASCII relief style and requested slightly more contrast. Glyph group opacity increased from 0.85 to 1 (about 18% stronger); individual ridge/edge opacity still varies. Preview cache version advanced so existing cards receive the adjustment.

D-163 (2026-10-18): widened the dock halo to 32px extension with 24px blur; added dock-specific mesh flow and 4.5s drift while keeping the envelope centred. Reduced-motion changes now update shader choice live. Lint and TypeScript pass. Browser checks cover changing transforms, live reduced-motion changes, Background motion off and pending-only aura presentation.

D-164/D-165 (2026-10-18): Add pointer cloud replaces coral border trace, with a shell-level click ripple that survives composer opening; keyboard centre origin and reduced-motion suppression included. Loading mesh speed 1.2, drift 3s. Focused pointer tracking/ripple cleanup/keyboard and aura motion preference browser checks pass; targeted lint and TypeScript pass. Full suite not rerun.

D-164 refinement (2026-10-18): user requested hover glow confined to Add. Applied overflow clipping on the circular button; shell-level activation dispersal remains intact. Focused hover/ripple/keyboard/reduced-motion smoke passes.

D-168 (2026-10-19): mobile Search/Add use full-width field above action row; desktop Add buttons align at the text bottom. AI status icon retains the common action baseline. Long text remains capped at 160px with internal scrolling; aura sizing accounts for the mobile dock. Lint/TypeScript and three focused responsive browser checks pass at 360/1280px; mobile screenshot visually reviewed. Full suite not rerun.

Aura adjustment (2026-10-19): user requested another 50% reduction. Active populated-dock opacity reduced from 0.45 to 0.225; footprint, blur, flow speed and timing unchanged.

D-168 corner correction (2026-10-19): mobile two-row Search dock uses a fixed 28px radius, matching Add, instead of desktop's capsule radius. Existing 8px inset gives the inner 20px search field a matching contour. Desktop stays a pill. Focused 360/1280px browser checks pass and mobile Search screenshot reviewed.

D-169/D-170 (2026-10-19): narrowed orphan target gap and strengthened return force; Search and Add use 8px field/control spacing on desktop and mobile. Mobile aura updated for 106px dock height. Thirteen graph/force tests and 360/1280px spacing/scrolling browser checks pass; lint and TypeScript pass. Mobile screenshot reviewed. Full suite not rerun.

D-172 (2026-10-19): global Sonner position is top-centre with 80px offset and 16px mobile side insets. TypeScript passes. No real AI failure triggered to test placement; full browser suite not rerun.

D-173 (2026-10-19): implemented submit-only search with separate draft/submitted state, stale-response protection, transparent auto-growing textarea, Shift+Enter, expand/collapse, plain Add and pastel Send. Filters/Fit remain available while typing and preserve drafts without submitting. Result navigation uses non-submit buttons; panel return focus is preserved. Lint and TypeScript pass; 92 unit tests and the full 41-test browser suite passed before the final Filters/Fit visibility correction, followed by five affected browser checks passing. Mobile/desktop screenshots reviewed at 360/1280px; keyboard and reduced-motion checks pass. No paid AI requests made during testing.

D-174 (2026-10-19): Add submit reuses the existing Search Send cloud/ripple CSS with pointer tracking, centre-origin activation and reduced-motion suppression. Two focused browser checks pass for Search/Add hover, clipping, click, keyboard submission and ripple cleanup; screenshot reviewed. Lint and TypeScript pass. Used non-URL text to avoid database writes or AI requests; full suite not rerun.

D-175 (2026-10-19): inspected the supplied LinkedIn video and implemented a masked animated processing border on Search/Add, with a much fainter nearby mesh spill. Five focused browser checks pass for pending-only visibility/fade timing, changing border angle, live reduced-motion and Background motion preferences, Add coverage, and 360/1280px layout. Screenshot reviewed; lint and TypeScript pass. Cleared the generated Next development cache after stale CSS was served. No database writes or AI requests; full suite not rerun.

D-175 review preview: `/tokens/glow` starts with the current processing border and 0.12 surrounding glow active; the preview toggle switches pending presentation without search or AI requests. User requested a way to see the effect directly. Browser screenshot and stop/restart verified; targeted lint and TypeScript pass.

D-178 (2026-10-19): prominent pastel Add pill with plus/text replaces the dock opener icon; multiline measurement uses actual button width. Five focused browser checks pass for responsive spacing, explicit search, multiline expansion and Send interaction at 360/1280px. No new dependencies or submission behavior changes.

D-179 (2026-10-19): inspected Libraries.dev's Get Pro reference; Add opener now has a grey base and clipped aurora wash/edge on hover and keyboard focus. Browser checks pass for base colour, changing gradient angle, hover exit, actual Tab focus, reduced motion, keyboard activation and 360/1280px layout. Hover screenshot reviewed; targeted lint and TypeScript pass. Full suite not rerun.

D-181/D-182 (2026-10-19): unified blue/pink/coral glow palettes; browser check compares actual computed colours across Search/Add/Send. Selected Add chips now have equal left/bottom insets and 20px lower parent corners. Focused palette and reduced-motion tag checks pass; the existing brief animation midpoint assertion needed one rerun and passed. Targeted lint and TypeScript pass; full suite not rerun.

D-183 (2026-10-19): AI Settings now uses connection cards with status chips, immediately available model dropdowns, Test, remove icons and existing fallback-order controls. Add new inserts provider/key/Save/Cancel inside the list; failed saves retain the draft, cancellation clears it, and successful saves become connected cards. Model lists load on opening the dropdown without exposing keys or adding paid requests. Mocked browser checks cover connected/error states, model changes, testing, reordering, removal, failed/successful saves, cancellation and 360/1280px layout. Desktop/mobile screenshots reviewed. 96 unit tests passed; 44 browser checks passed initially, then the updated old provider-flow check and existing timing-sensitive tag animation check both passed on rerun. Targeted lint and TypeScript pass. Real keys and paid provider requests were not exercised.

D-187 (2026-10-19): adapted the official Neon Drift 5×5 diagonal wave without installing the full loader collection; preserved upstream product-use license. Settings headings/description render immediately. Initial connection, model-list and action loading use the indicator; reopening Settings restores account-scoped metadata in the current tab with Connecting chips until saved statuses refresh. No persistent browser storage, API key caching or additional provider health calls. Added visible/accessible Background motion explanation. Delayed-response browser fixtures verify header visibility, 25-dot animation/reduced motion, model loading and warm-card status refresh at 360/1280px. Lint and TypeScript pass; affected Settings checks and screenshots reviewed. Full suite not rerun.

D-188/D-189 (2026-10-19): audited shared controls, colour/spacing use and avoidable rendering work; full findings in UI_AUDIT.md. Home/Filters share the home-style segmented radio control; compact tag chips share one renderer across four views. Removed unreachable old search panel/state/props and deferred theme implementation/dependency; dark mode remains. Consolidated composer corner tokens, fixed undefined secondary-hover/toast text tokens, limited shared Button transitions, and unmounted the pending mesh after its fade. Settings is wider with aligned title/Close; AI cards have drag handles, Up/Down keyboard priority, rollback on save error, short red error chips and silent successful reorder. Lint, TypeScript, production build and git diff whitespace checks pass. 99 unit tests pass. Final full browser run passed 47/48; the remaining selected-tab colour check passed after clearing stale generated development CSS (48 checks verified across the run and rerun). Mobile/desktop Settings/composer screenshots reviewed; keyboard and reduced-motion paths covered. No real-key changes, paid AI probes, production load or physical touch-device testing. Nine existing high npm advisories remain in lint/shadcn tooling chains; no dnd-kit advisory was reported.

D-190 (2026-10-19): added Everything helper copy and an intrinsic shared grid row for Filter tab details. Inactive details are invisible, aria-hidden and inert where interactive, preserving panel dimensions without a fixed height. Existing delete/tag actions remain unchanged. Lint and TypeScript pass; mobile/desktop browser checks verify equal panel height and position across Everything/Dead/Untagged and the existing search flow. Full suite not rerun for this local layout change.

D-191–D-193 (2026-10-19): replaced the waitlist shell with a dark product landing inspired by the supplied Lovable/Arc/Notion references. Broad token-based gradients frame real public-demo graph, capture and search WebP images (about 110 KB combined); no application/graph renderer runs on the landing page. Existing invite-only waitlist and Google/email sign-in remain. Added responsive product sections, native keyboard-accessible FAQs, skip navigation, image dimensions/preloading/lazy loading and reduced-motion entry. Rubik via next/font replaces Fraunces for headings and larger copy; all shared heading primitives and the empty-canvas heading are bold. Shared glass tokens now cover dialogs, sheets and popovers as well as existing dock/menu surfaces, with solid fallback and reduced-transparency support. Lint and TypeScript pass, production build passes, 99 unit tests and all 50 browser tests pass. Seven affected responsive checks also pass after final heading/spacing cleanup. Desktop/mobile landing and Settings screenshots reviewed. No deployment, real waitlist submission, account changes or paid AI requests performed.

D-194 (2026-10-19): final user choice is Inter via next/font for headings and large landing copy, retaining the supplied 550 weight, white heading token, -0.06em tracking and 70px/63px desktop hero (44px mobile). Removed the unused Rubik download and kept compact UI in Geist. Shared Dialog/Sheet/Popover title weights follow the same contract. Lint/TypeScript pass; four mobile/desktop landing/Settings checks pass, including exact desktop metrics and current sign-in heading styling. Previous waitlist/magic-link assertions were updated to match concurrent account-flow changes; auth implementation was left untouched. Desktop preview saved. Full suite not rerun for this typography change.

D-195–D-196 (2026-10-19): opened sign-up. Removed the waitlist form/action and dropped the empty `waitlist` table (migration `20261019020000_profiles_open_signup.sql`, applied). `/login`, `/signup`, `/reset` and `/reset/new` share one form: Google, email + password, emailed code (`verifyOtp` type `signup` / `recovery`, with "Send a new code"), new password. Magic link removed. Added `profiles` (own-row RLS) and the onboarding at `/app/welcome`; `/app` redirects there until it is finished, keeping `?add=` and the OpenRouter `?ai=` result. DiceBear voxel avatars are drawn by `/avatar/<style>/<seed>` (server only, cached). Profile menu and panel show the name and picture. Lint, TypeScript, 102 unit tests and all 53 browser tests pass (new: sign-in/sign-up/reset links, `/reset/new` guard, onboarding keyboard and reduced motion via `/tokens/welcome`). Not checked end to end: a real sign-up, code and reset email, because sign-ups and SMTP are dashboard settings (`docs/SUPABASE_SETUP.md` §3, §7).

D-214 (2026-10-19): completed the sixteen landing annotations: independently seeded aurora canvases and matching device-rim light; larger framed demo; centered heading and equal, blended product cards; centered How it works panel with top-aligned controls and distinct browser/globe/platform illustrations; scene-lit bubbles and coloured platform logos; square story section edges; varied rectangular bento with shared pointer-border lighting; marbled, pointer-reactive footer. Section spacing uses one responsive token. Lint and TypeScript pass. All 102 unit tests pass; 57/59 browser tests passed initially, and the two stale filter-order assertions passed after accounting for the existing Favourites option (59 verified across run and rerun). Desktop artwork inspected; mobile overflow, keyboard selection and reduced-motion paths covered. YouTube playback and physical-device GPU performance were not verified. No dependencies, deployment or account mutations.

D-216 (2026-10-20): at the user's request, reversed the latest follow-up (full-width header, stacked illustrations, copied aurora rim and Liquid Object sphere) and restored the original soft gradient-horizon footer from their screenshot. Removed the experiment's model, texture, generator, vendored component and Three.js dependencies; retained unrelated workspace edits. TypeScript, lint and all five landing browser checks pass. Full application suite not rerun for this restoration.

D-219 (2026-10-20): made the demo bezel opaque by replacing alpha-muted gradient stops with solid neutral tokens. Replaced the italic headline loop with the supplied one-pass gradient sweep (landing-scoped colour tokens, corrected blur(0) endpoint, immediate final state for reduced motion). Main content sections now have a 100svh minimum and increased responsive vertical padding. Lint and TypeScript pass; all five landing checks pass including a regression check that the gradient resolves in reduced motion. Full application suite not rerun.

D-220 (2026-10-20): replaced the pinned image swap with a continuous three-image column and sticky desktop copy. Scroll selection works forward/backward, keyboard step buttons scroll to artwork, and progress follows the active image. Reused the workspace search glow and mesh in the demo; suggestions now precede the input. Hero sweep uses workspace palette tokens. Lint, TypeScript and all five focused browser checks pass, including sticky copy, both scroll directions, mobile ordering and reduced motion. Full application suite not rerun.

D-221 (2026-10-20): matched aurora uniforms to the footer palette; retained curated remote preview URLs and added delayed still-frame video loading on focused cards, with cancellation and error/timeout fallback. Enabled graph wheel zoom and prevented wheel page scroll only over the graph surface. Three Popular unit checks and seven landing browser checks pass; an additional one-off live CDN check decoded and displayed a real reference frame. TypeScript/lint pass. Full application suite not rerun; external preview availability remains dependent on its host.

D-222–D-223 (2026-10-20): changed navigation to a full-width, square, 64px sticky bar. Replaced shared glow tokens and shader colours with the supplied Lovable light-blue/blue/pink/red/orange palette. Hero text uses the exact supplied sweep stops and resting-colour variable; aurora is brighter, bento tint is blue-led, and Add/Send/processing glows share all five stops. Updated design tokens documentation. Refreshed the project's local preview server after detecting stale compiled global CSS. Lint/TypeScript and 103 unit tests pass. Full browser run passed 60/61; the old three-colour assertion was updated for five colours and passed its focused rerun (all 61 verified). Desktop hero/bento screenshots inspected. No deployment or physical GPU-device test.

D-225 (2026-10-20): fixed the separate graph-thumbnail cache retaining ASCII after the popup video decoded. LinkThumb now reports decoded media; GraphCanvas bakes that frame once and repaints the node using the same preview. Removed the demo input’s inner outline while retaining rounded-form focus feedback. Lint/TypeScript and ten landing/ASCII browser checks pass. The new regression records a small local video and verifies its frame is drawn into the graph canvas, alongside the popup. Full application suite not rerun.

D-230–D-234 (2026-10-20): made the phone preview 9:18, increased heading gaps, added once-on-scroll sweeps to the footer and requested phrases, corrected tablet bento positions and disabled desktop pins on touch devices. Added an in-view-only AI mesh. Froze 50 Popular samples and captured their JPEG stills (383,858 bytes total); only zoomed visible nodes request them, sequentially, and decoded images update graph cards. Fixed single-frame MP4 previews to use loadeddata. Added convex flowing soap-film shading and pointer/swipe distortion above the original footer ellipse, with bounded rendering and reduced motion; brightened hero ribbons. All 18 landing/ASCII checks pass, including 320/390/768/1024 touch widths, local lazy thumbnail requests, mesh visibility, pointer response and reduced motion. Three Popular unit tests pass. TypeScript passes. A wider smoke run passed 10/11; its unrelated Google sign-in iframe focus assertion expects 1px but receives 2px, confirmed on focused rerun. Full application suite not rerun; physical-device GPU checks and exact video-motion comparison unavailable.

D-236 (2026-10-20): restyled the shared auth shell to the supplied reference with a 350px form, large Pandora mark, rounded 44–46px controls and a bottom animated workspace mesh. Moved Google after the password submit and divider. GIS uses its official outline_dark pill and full-colour logo; the redirect fallback has a local coloured Google SVG. Matched the iframe colour scheme so its transparent margins blend with the dark page. Existing nonce-protected ID-token, password, reset, verification and safe-next handling are retained. Lint and TypeScript pass. All 14 responsive-auth/smoke checks verified (13 in the combined run, desktop focused rerun after stabilising a Google-initialisation measurement). Phone and desktop screenshots inspected. Full app suite and a completed live Google account sign-in were not run.

D-238–D-239 (2026-10-20): removed the zoom guard from explicitly opened node previews while keeping automatic thumbnail loading behind close zoom. Added a real pointer-hover regression at overview zoom; cached image repaint and zero initial thumbnail requests remain verified. Increased bento border/surface hover opacity modestly and switched quote borders to shared brand stops. Lint and TypeScript pass; four focused browser checks pass. Full app suite not rerun.

D-240 (2026-10-20): quote border gradients now use each brand hue once in light-to-dark order, without the processing gradient's repeated blue endpoint. Lint and the focused landing layout browser check pass. Full suite not rerun.

D-241–D-242 (2026-10-21): increased padding between non-hero sections and added outer space around How it works; kept hero sizing unchanged. Tall stories pin only after their bottom is visible. Quote rules now follow the brand spectrum once from warm peach/orange/red through pink to cool blue. Added gradient heading paint padding and opened h2 line height to 1.15 so lower glyphs are not clipped. Inspected close-up heading screenshots. Lint/TypeScript and all 18 landing checks pass; six focused desktop/touch heading checks rerun after the final line-height adjustment. Updated the bubble pointer check to observe the current shader stir rather than a removed debug attribute. Full application suite not rerun.

D-243–D-245 (2026-10-21): extracted bento lighting into shared card-glow styles and a delegated requestAnimationFrame-batched pointer listener mounted once in the root layout. Added the effect to landing product/story cards, app grid cards, graph previews, provider cards and share prompt. How it works uses the outer panel only; its illustration lighting is unchanged. Keyboard focus centres the glow, overlays ignore pointer events, and reduced motion removes fades. Expanded the wash into three soft overlapping ellipses and broadened border lighting to reduce coloured fringing. Two provider-card interaction tests and three shared-glow/landing checks pass. Lint/TypeScript checked; full application suite not rerun.

D-246 (2026-10-21): expanded shared card washes to 650–760px, softened their colour density, and broadened border lighting to 680px. Lint and both card-glow browser checks pass. Full suite not rerun.

D-247–D-250 (2026-10-21): replaced the three How it works illustrations with five local interactive scenes. AddComposer, ReferenceCard (including tags/Open/Add to mine), TagViewTabs, FiltersPanel, FavoriteToggle and DockAura are shared with the workspace; only demo data and handlers differ. Scenes retain edits, mount graphics only in view, use a landing-page sample, centre its graph preview, omit numbers and lock Popular. Product cards now share neighbour border/surface lighting. Graph previews dynamically avoid controls, toast notices and visual-viewport edges, and shrink with internal scrolling when needed. The header no longer blocks graph input between its controls. Added responsive interaction/no-write checks, centred-card/locked-tab checks, neighbour-light tests, collision/resize/top-hit browser checks and three pure placement tests. Updated the existing palette assertion to the approved six-colour brand palette and added its peach to the Send cloud.

Validation for D-247–D-251: lint and TypeScript pass; all 101 unit tests pass, including three placement cases. The 49 relevant landing/workspace cases passed across the broad run and focused reruns (two animation checks were timing-sensitive under parallel load); ten responsive demo/search/glow/placement checks also passed. The palette assertion now checks the approved six colours consistently across composer and button glows. A final seven-case run passes after the rapid-hover sizing fix, including actual pointer movement across multiple reference nodes, phone/desktop obstacle placement, resize, header hit testing and all three walkthrough widths. Final lint/TypeScript pass. The separate footer bubble shader check previously failed to mount its canvas and remains unresolved; full application suite and physical-device checks were not run.

D-252 (2026-10-21): replaced the Paper footer pass with a smooth Three.js sphere, offset perspective framing, independently advected front/far-wall film fields, polarization-aware Airy interference, Snell transmission and ray/sphere far-wall sampling. Added a shared 1D brand palette texture, gust/wind controls, fine horizontal lamination and colour/depth macro-blur pass. Preserved CSS fallback and the footer layout. The module/GLSL load only on the first footer visit; the cached scene pauses off screen, under reduced motion and in hidden tabs, with 24 fps and phone/desktop pixel caps, context handling and explicit GPU cleanup. Standalone GLSL and controls are documented in docs/FOOTER_BUBBLE.md. Production build, lint, TypeScript, all 103 unit tests and all 22 landing/footer browser tests pass. Inspected still/moving and phone/desktop screenshots. Motion checks compare actual rendered images; failure checks cover WebGL and shader requests. Physical-device GPU timings and full application E2E suite were not run. npm audit reports no advisory for Three.js; the nine existing high-severity findings belong to the pre-existing development-tool dependency chain and were not changed.

2026-10-21 — D-256–258: refined local walkthrough controls/backdrop/favourite timing, lowered and sped up hero aurora, and shared branded error recovery across root/route/404 fallbacks with a tokens preview. Deferred graph zoom-preview state updates because the library can fire zoom-end during render when bounds change.
Validation: TypeScript and ESLint passed. 27 Chromium checks passed across error/404 recovery, five walkthrough scenes (320/768/1440), graph placement, landing responsive/keyboard/reduced-motion and footer behavior. Visually inspected desktop Popular backdrop and phone/desktop error previews. Production root-layout failure and physical devices were not exercised.
D-266 validation: lint and TypeScript passed; six Chromium checks passed for section links at 1440x900, user 1478x1244, tablet 768x900, reduced motion and existing How scroll behavior.
