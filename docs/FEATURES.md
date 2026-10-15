# DesignKit — Feature List

Priorities: **P0** = v1 must ship · **P1** = v1 if time, else v1.1 · **P2** = v2+

## Capture
| Feature | Priority | Notes |
|---|---|---|
| Paste URL → metadata preview → save | P0 | ⌘K / `N` from anywhere |
| Server metadata fetch (title, desc, og:image, favicon, site) | P0 | SSRF-safe, 5 s timeout |
| og:image copied to Supabase Storage | P0 | Prevents link-rot + enables ASCII canvas sampling (same-origin) |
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
| Heuristic auto-tag suggestions | P0 | Domain dictionary + meta keywords + existing-tag match |
| Manual item ↔ item links | P0 | |
| Notes on items | P0 | Plain text, v1 |
| Rename / merge tags | P1 | |
| LLM auto-tagging (Claude Haiku) | P2 | |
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

## Look & feel
| Feature | Priority | Notes |
|---|---|---|
| Full canvas + floating bottom dock | P0 | D-35/D-39; Add new, search, Filters, Reset view; wheel zoom, no percentage or +/− buttons |
| Reset view fits the current graph results | P0 | Entire graph without search/filter; centres and fits matching nodes when active. Empty matches keep camera stable |
| Top-right profile dropdown + simple Profile/Settings panels | P0 | D-36; existing Sign out action; no profile editing or theme toggle in this pass |
| Lucide app iconography | P0 | D-37; use installed `lucide-react` |
| Lovable-inspired workspace colour | P0 | D-40; static blue/pink/coral wash, tinted mark, pastel Add action; subdued behind populated graphs |
| Dark Lovable-derived token system | P0 | See `DESIGN_SYSTEM.md` |
| Vivid mesh gradient + grain on landing / empty / onboarding | P0 | D-24 |
| ASCII empty / loading / success / error states | P0 | |
| ASCII shimmer background on hover cards | P0 | Respect reduced-motion |
| ASCII landing hero | P0 | |
| Reduced-motion fallbacks | P0 | |

## Account & data
| Feature | Priority | Notes |
|---|---|---|
| Google + magic-link sign-in | P0 | |
| Invite-only (Supabase sign-ups disabled) | P0 | D-25 |
| Landing waitlist form | P0 | D-25 |
| JSON export of all data | P0 | Cheap, builds trust |
| Account deletion | P1 | |
