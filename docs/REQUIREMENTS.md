# DesignKit — Requirements (Draft v0.1)

> Status: **Draft** · Last updated 2026-10-15> Every change to scope goes through `docs/DECISIONS.md` first.

## 1. Problem

Designers save inspiration the moment they see it — a component library on X, a motion study on Instagram, an ASCII experiment on Dribbble. Saving is instant. **Finding it again is not.** Hundreds of links pile up across bookmarks, DMs-to-self and screenshots, with no structure and no visual memory of what each one was.

## 2. Product in one line

A dark, content-first **visual graph of your design inspirations** — save a link in seconds, tag it, and find it again by seeing how it connects to everything else (Obsidian graph view, built for designers).

## 3. Target user

- **Primary:** a product/UI designer (you) who collects inspiration daily, mostly on mobile while scrolling, and retrieves it on desktop while designing or prompting Claude/v0/Lovable.
- **Secondary (later):** other designers. v1 is invite-only (you first) with a waitlist. The data model is multi-user from day one, so opening sign-ups later is a settings change. Sharing and collaboration are out of scope for v1.

## 4. Goals (v1)

| # | Goal | Measured by |
|---|------|-------------|
| G1 | Saving is as fast as finding | Paste-to-saved ≤ 10 s, share-sheet-to-saved ≤ 5 taps |
| G2 | Retrieval in seconds | Any saved item found in ≤ 3 interactions (search, tag click, or graph hover) |
| G3 | Visual memory | Every item has a thumbnail (real or generated) — 0 blank cards |
| G4 | Structure without effort | ≥ 1 tag suggested automatically for common sources |
| G5 | Passes web standards | Lighthouse a11y ≥ 95, Web Interface Guidelines checklist clean, keyboard-only usable |

## 5. Non-goals (v1)

- Sharing, public boards, collaboration, comments
- Browser extension (v2)
- AI/LLM tagging (v2 — v1 uses heuristics only)
- Paid screenshot services
- Light mode
- Native mobile app (PWA covers it)

## 6. Functional requirements

### 6.1 Auth
- FR-1 Sign in with **Google OAuth** or **email magic link** (Supabase Auth). No passwords.
- FR-2 Every row is owned by one user; Row Level Security enforces it.
- FR-2a v1 is **invite-only**: Supabase sign-ups are disabled and users are invited from the dashboard. The landing page has a **waitlist** email form.

### 6.2 Capture
- FR-3 **Paste URL:** a global "Add" (⌘K / `N`) accepts a URL, fetches metadata (title, description, og:image, favicon, site name) server-side, shows a preview, suggests tags, saves.
- FR-4 **Mobile share sheet:** installable PWA registered as a Web Share Target. Sharing a link from X/Instagram/Chrome opens the Add sheet pre-filled. *(Android Chrome only — iOS Safari does not support web share targets; iOS users paste.)*
- FR-5 **Bulk import:** paste many URLs (one per line), upload a browser bookmarks HTML export, or a CSV (`url,tags,note`). Imports are queued and fetched with progress shown; failures listed, never silently dropped.
- FR-6 Duplicate URL detection (normalised URL) — offer to open the existing item instead.

### 6.3 Items
- FR-7 An item = URL + title + description + thumbnail + favicon + site name + note + tags + manual links + created date.
- FR-8 Edit / delete. Delete hides the item at once and only sends the delete after a 10 s undo toast expires (D-28).
- FR-9 **Thumbnail:** og:image if available, copied into our storage (avoids link-rot and CORS). If none → **generated ASCII placeholder** from domain + favicon. Zero paid services.
- FR-10 Clicking "Open" goes to the original URL in a new tab (`rel="noopener noreferrer"`).

### 6.4 Tags (hierarchical)
- FR-11 Items can have **multiple tags**.
- FR-12 Tags are **nested paths** — `components/buttons/animated` creates the chain `components → buttons → animated`, each a node in the graph (branching tree).
- FR-13 Each **root tag** gets a colour from a curated palette; child tags inherit the root hue in lighter/darker steps. Colours are editable.
- FR-14 An item's node colour = colour of its **first (primary) tag**; reorderable.
- FR-15 **Auto-tag suggestions (heuristic, no LLM):** known-domain dictionary (e.g. `magicui.design → components/react`), `meta keywords` / `article:tag`, and matches between page title/description and your existing tags. Suggestions are chips; nothing is applied without a click.
- FR-16 Rename/merge tags (rename a parent → children move with it).

### 6.5 Manual links
- FR-17 Link any two items directly ("this motion study ↔ that component library"). Shown as a distinct edge style.

### 6.6 Graph view (primary view)
- FR-18 Force-directed graph of item nodes + tag nodes, colour-coded by tag.
- FR-18a **Semantic zoom:** zoomed out, an item is a coloured dot. Past a zoom threshold, the node renders its thumbnail (clipped, with a tag-coloured ring). Only thumbnails in the viewport are drawn.
- FR-19 Hover a node → highlight it and its neighbours, dim the rest, and show a **hover card**: thumbnail, title, domain, tag chips, a subtle ASCII shimmer background, and action buttons (**Go ↗** opens the link, **Details**, **Link to…**). The card is a DOM overlay and is keyboard reachable.
- FR-20 Click a node → side panel with thumbnail, title, link, note, tags, linked items.
- FR-21 **Filters panel (Obsidian parity):**
  - Search files (fuzzy across title, description, note, domain, tags)
  - Toggles: Tags (show tag nodes), Orphans, Manual links, Arrows
  - Groups: tag → colour mapping list, add/edit groups
  - Display: node size, label fade threshold, link thickness
  - Forces: center, repel, link force, link distance
  - Extra: filter by tag(s), domain, date added
- FR-22 Filter + search state lives in the URL (shareable, survives refresh).
- FR-23 Zoom, pan, fit-to-screen, focus on node (`F`), reset (`0`).

### 6.7 Grid view (secondary + accessible view)
- FR-24 Card grid of the same filtered set with thumbnails. Same filters/search.
- FR-25 Fully keyboard and screen-reader navigable — this is the accessible equivalent of the canvas graph.

### 6.8 States
- FR-26 Empty, loading, success, and error states all designed — ASCII-styled, with the mesh-gradient + grain treatment on empty/onboarding states.

### 6.9 Workspace layout (D-35–D-38)
- FR-27 The graph occupies the full workspace canvas. A floating bottom toolbar holds Add new, search, Filters and one Reset view button. Wheel/scroll zooms; no +/− buttons or percentage display (D-39). Reset fits all nodes when search/filter is inactive, or centres and fits matching nodes when active. Fit respects viewport padding and floating controls; empty results show a no-results state without invalid camera movement.
- FR-28 A profile icon at the top right opens a keyboard-accessible dropdown: Profile, Settings and Sign out. Profile and Settings open simple panels; Sign out uses the existing auth action.
- FR-29 App iconography uses `lucide-react`. The initial workspace shell may precede the graph/capture implementation, with pending controls clearly labelled or disabled.
- FR-30 The workspace uses the supplied Lovable reference for soft blue, pink and coral background washes, dark floating controls and a pastel Add action (D-40). Colour is permitted beyond content. A populated graph reduces the wash intensity to protect node readability; gradients stay static and all colours use shared CSS tokens.

## 7. Non-functional requirements

| Area | Requirement |
|------|-------------|
| Performance | Graph smooth (≥ 50 fps) at 2,000 nodes on a mid laptop; first load < 2.5 s LCP |
| Accessibility | WCAG 2.2 AA; full keyboard support; `prefers-reduced-motion` stops ASCII/graph animation; grid view as non-canvas equivalent |
| Security | RLS on every table; metadata fetcher blocks private/loopback IPs (SSRF), times out at 5 s, caps body size; no secrets on client |
| Privacy | No analytics beyond Vercel Analytics (opt-out); user data exportable as JSON |
| Reliability | Imports resumable; no data loss on failed fetch (item still saves with placeholder) |
| Responsiveness | Works at 360 px wide; graph usable with touch (pinch/drag) |
| Code quality | Ponytail rules: smallest complete change, public libraries over custom code, no speculative abstraction |

## 8. Open questions

Tracked in `docs/DECISIONS.md → Open questions`.
