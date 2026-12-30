# Pandora — Feature List

Priorities: **P0** = v1 must ship · **P1** = v1 if time, else v1.1 · **P2** = v2+

## Capture
| Feature | Priority | Notes |
|---|---|---|
| Paste URL → metadata preview → save | P0 | ⌘K / `N` from anywhere |
| Server metadata fetch (title, desc, og:image, favicon, site) | P0 | SSRF-safe, 5 s timeout |
| og:image copied to Neon Object Storage | P0 | Prevents link-rot + enables ASCII canvas sampling (same-origin) |
| Generated ASCII placeholder thumbnail | P0 | Domain initials + favicon, deterministic per domain |
| Duplicate URL detection | P0 | Normalise (strip `utm_*`, trailing slash, `www.`) |
| PWA install + Web Share Target | P0 | Android Chrome; iOS falls back to paste |
| Bulk import: pasted URL list | P0 | |
| Bulk import: bookmarks HTML / CSV | P1 | |
| Manual thumbnail upload / paste image | P1 | For X/IG posts with no og:image |
| Browser extension | P2 | |

## Organise
| Feature | Priority | Notes |
|---|---|---|
| Multiple tags per item | P0 | |
| Nested tags (`a/b/c`) → branching tree nodes | P0 | |
| Tag colour palette, child shades inherit root hue | P0 | |
| Item colour = primary (first) tag | P0 | Drag to reorder tags |
| Manual tagging with autocomplete | P0 | Heuristic suggestions removed (D-47) |
| Duplicate-tag guardrails: plurals, aliases, typo match, merge → alias | P1 | Phase 4, `docs/LLM_TAGGING.md` §4 G1–G3, G7 |
| Manual item ↔ item links | P0 | |
| Notes on items | P0 | Plain text, v1 |
| Rename / merge tags | P1 | |
| Connect your own AI (OpenRouter button or pasted Gemini/OpenAI/Anthropic key) | P1 | Phase 7a, D-64 |
| Manual mode + clear "AI unavailable" status when nothing is connected or the AI fails | P1 | Phase 7a, D-69; no Pandora-paid AI |
| LLM auto-tagging with duplicate guardrails: links are tagged and added without review | P1 | Phase 7b, `docs/LLM_TAGGING.md`, D-102; built, page scrub pending |
| Paste a whole website: one node per component, linked to the website | P1 | D-100; built |
| Bulk adds: one Undo for the batch, "1/20" review pager on the cards, Delete on a card | P1 | D-104; built |
| Offline: links wait on the device; AI down: saved untagged, tagged when it's back | P1 | D-103; built |
| Search waits 1 s after typing | P1 | D-101; built |
| AI smart search on Enter ("a blue glassy button from last week") | P1 | D-107; built |
| Tag every untagged link with AI, with Undo | P1 | D-108; built |
| Monthly dead-link check + Dead view with Remove all | P1 | D-106; built |
| Filters panel: toggles, views, forces, colour groups (URL-synced) | P0 | D-109; built |
| Detail panel: edit title/note/tags, manual "Link to…" | P0 | D-109; built |
| Keyboard shortcuts + `?` cheatsheet | P1 | D-109; built |
| Add pill in natural language (links + context), replacing the dock | P0 | D-121; built |
| Flat canvas whenever nodes show; moving mesh on the empty canvas | P1 | D-120; built |
| Popular graph (curated CollectUI set) with Add to mine | P1 | D-73; built |
| Edit tags on any node from its card; fly to a link right after saving it | P0 | Phase 3; built |
| Re-tag library (reviewed suggestions) | P1 | Phase 7c, D-66 |
| Monthly dead-link check + review list | P1 | Phase 7d, D-67, no AI |
| Collections / boards | P2 | Tags may be enough — revisit |

## Find
| Feature | Priority | Notes |
|---|---|---|
| Force graph view (items + tag nodes) | P0 | |
| Semantic zoom: dot → thumbnail node | P0 | D-22 |
| Hover → neighbour highlight + hover card (thumbnail, ASCII shimmer bg, Go/Details/Link) | P0 | D-22 |
| Click → detail side panel | P0 | |
| Fuzzy search (title, desc, note, domain, tags) | P0 | Matches highlight in graph, others dim |
| Filters panel: Tags / Orphans / Links / Arrows toggles | P0 | Obsidian parity |
| Filters panel: Groups (tag → colour) | P0 | |
| Filters panel: Display + Forces sliders | P0 | |
| Filter by tag, domain, date | P0 | |
| URL-synced filter state | P0 | |
| Grid view (accessible equivalent) | P0 | |
| Keyboard shortcuts (`/` search, `G` graph, `L` grid, `F` focus, `0` reset, `Esc`) | P0 | `?` shows cheatsheet |
| Local graph (show only N hops around a node) | P1 | Obsidian's "local graph" |
| Saved filter presets | P2 | |
| Smart search (plain-language → tags, words, site, dates) | P1 | Phase 7c, D-66; Fuse fallback without AI |

## Look & feel
| Feature | Priority | Notes |
|---|---|---|
| Full canvas + floating bottom dock | P0 | D-35/D-39; Add new, search, Filters, Reset view; wheel zoom, no percentage or +/− buttons |
| Reset view fits the current graph results | P0 | Entire graph without search/filter; centres and fits matching nodes when active. Empty matches keep camera stable |
| Top-right profile dropdown + simple Profile/Settings panels | P0 | D-36; existing Sign out action; no profile editing or theme toggle in this pass |
| Lucide app iconography | P0 | D-37; use installed `lucide-react` |
| Lovable-inspired workspace colour | P0 | D-43; static blue/pink/coral wash, tinted mark, pastel Add action; subdued behind populated graphs |
| Squircle workspace controls and panels | P0 | D-44; native corner-shape with rounded fallback |
| Dock-anchored Add/Search/Filters | P0 | D-45; Search button opens input, non-modal panels above toolbar, no backdrop |
| GSAP motion direction | P0 | D-46; GSAPify reference catalogue; implementation and future plan in `MOTION.md` |
| Temporary supplied brand icon | P0 | D-49; graph header icon-only; shared SVG on landing/sign-in |
| Empty mesh and populated capture glow | P0 | D-71; Paper mesh only while empty, flat dark populated canvas, continuous blue/cyan dock glow with shoreline reveal and pending-work waves (D-83–D-86) |
| Add-only coral border trace | P0 | D-51–D-53; one growing sweep, holds fully covered; other buttons use a faint coral hover glow |
| Rounded profile pill | P0 | D-53; 44px high, account avatar with UserRound fallback, chevron on right; round instead of squircle |
| Popular / Your tags selector | P0 | D-55; curated resources versus personal graph; curated collection pending |
| Frosted chrome and dock-width panels | P0 | D-56; blur with solid fallback, evenly padded profile menu, red Sign out |
| Shared control interaction states | P0 | D-62; soft translucent hover, white active controls, neutral keyboard outline; Add keeps its pastel fill and hover trace |
| Pausable mesh drift | P0 | D-58; subtle GSAP motion, Settings switch, automatic reduced-motion override |
| Dark Lovable-derived token system | P0 | See `DESIGN_SYSTEM.md` |
| Vivid mesh gradient + grain on landing / empty / onboarding | P0 | D-24 |
| ASCII empty / loading / success / error states | P0 | |
| ASCII shimmer background on hover cards | P0 | Respect reduced-motion |
| ASCII landing hero | P0 | |
| Reduced-motion fallbacks | P0 | |

## Account & data
| Feature | Priority | Notes |
|---|---|---|
| Google or email + password sign-in, code-verified sign-up, password reset | P0 | D-195 |
| Open sign-up | P0 | D-195 |
| First-run onboarding: name, DiceBear picture, AI, interests, share | P0 | D-196 |
| Graph export: JSON, CSV, Markdown | P0 | D-78; profile menu, authenticated paginated downloads, graph records only |
| Account deletion | P1 | |
