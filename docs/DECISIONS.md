# DesignKit — Decision Log

Format: one entry per decision. **Never edit a past decision.** Supersede it with a new entry that links back.
Status: `Accepted` · `Pending` (needs user input) · `Superseded by D-xx`

| ID | Date | Decision | Why | Status |
|---|---|---|---|---|
| D-01 | 2026-10-15 | Next.js (App Router) + React + TypeScript | User requirement | Accepted |
| D-02 | 2026-10-15 | Dark mode only in v1 | User requirement; halves design/QA surface | Accepted |
| D-03 | 2026-10-15 | **Cloud + login** via Supabase (Postgres, Auth, Storage) | User wants it across phone and laptop; one service covers DB, auth and files | Accepted |
| D-04 | 2026-10-15 | Sign-in: **Google OAuth + email magic link**, no passwords | User choice | Accepted |
| D-05 | 2026-10-15 | v1 capture: **paste URL, mobile share sheet (PWA Web Share Target), bulk import** | User choice. Browser extension deferred to v2 | Accepted |
| D-06 | 2026-10-15 | Share sheet works on Android only; iOS users paste | iOS Safari has no Web Share Target support. Platform limit, not a choice | Accepted |
| D-07 | 2026-10-15 | **Multiple, nested tags** (`a/b/c`). Each level is a graph node, forming a branching tree | User: "multiple tags … nodes in nodes in a branching tree" | Accepted |
| D-08 | 2026-10-15 | Parent tags derived from `path` string, no `parent_id` | Nothing to keep in sync; rename = string prefix replace | Accepted |
| D-09 | 2026-10-15 | **Manual item↔item links** in addition to tags | User requirement | Accepted |
| D-10 | 2026-10-15 | Auto-tag suggestions in v1 are **heuristic only** (domain dictionary, meta keywords, existing-tag match); suggestions never auto-apply | User: "if not then for v1 it's fine". LLM tagging is v2 | Accepted |
| D-11 | 2026-10-15 | Node colour = **primary (first) tag's** colour; child tags shade the root hue | User: "color code each node according to tags" | Accepted |
| D-12 | 2026-10-15 | Missing thumbnail → **generated ASCII placeholder** (no paid screenshot service) | User choice; zero cost | Accepted |
| D-13 | 2026-10-15 | og:image is **copied into Supabase Storage** on save | Social CDN URLs expire (link rot), and the ASCII canvas needs same-origin pixels | Accepted |
| D-14 | 2026-10-15 | Base design system: **Lovable DESIGN.md, inverted to dark** (cream-on-charcoal, opacity neutrals, inset buttons) | User choice | Accepted |
| D-15 | 2026-10-15 | **UI is colourless**; colour only in graph, tags and thumbnails | User requirement #11 | Accepted |
| D-16 | 2026-10-15 | Mesh gradient + grain **only on landing, empty and onboarding states**; the working canvas stays flat | User choice; keeps the content-rich canvas readable | Accepted |
| D-17 | 2026-10-15 | ASCII used for: empty/loading/success/error states, card hover effects, UI chrome, landing hero | User choice | Accepted |
| D-18 | 2026-10-15 | Graph library: **react-force-graph-2d** | Obsidian-like d3-force feel, custom canvas painting, proven at thousands of nodes | Accepted |
| D-19 | 2026-10-15 | Search is **client-side Fuse.js** over loaded nodes | The graph already loads everything; zero backend work. Revisit past ~10k items | Accepted |
| D-20 | 2026-10-15 | A **grid view** ships in v1 as the accessible equivalent of the canvas graph | A canvas isn't screen-reader navigable; needed to meet WCAG and web guidelines | Accepted |
| D-21 | 2026-10-15 | Focus ring is cream (not Lovable's blue) | No UI colour (D-15), still visible | Accepted |
| D-22 | 2026-10-15 | **Semantic zoom on graph nodes.** Zoomed out: coloured dot. Zoomed in past a threshold: the node shows its thumbnail. Hover: a DOM card with the thumbnail, a subtle ASCII shimmer background and action buttons (Go ↗, Details, Link) | User answer to Q-01. The hover card is DOM, not canvas, so its buttons are keyboard- and screen-reader-accessible | Accepted |
| D-23 | 2026-10-15 | Fonts: **Geist** (UI), **Geist Mono** (ASCII, labels), **AV Estiana** (landing accent + headings), with Fraunces as the fallback | User choice. AV Estiana appears to be commercial, so we need the licence + woff2 files before Phase 5 | Accepted |
| D-24 | 2026-10-15 | **Vivid, Duet-style mesh gradient** on landing, empty and onboarding states. This is a deliberate exception to D-15, limited to those surfaces | User choice. The working canvas stays flat and colourless | Accepted |
| D-25 | 2026-10-15 | v1 is **invite-only (you first)**, with a **waitlist** on the landing page and open sign-up later | User choice. Done with Supabase "disable sign-ups" plus users invited from the dashboard, so no allowlist code. The waitlist is one table | Accepted |
| D-26 | 2026-10-15 | **Destructive** actions/errors use one muted red (`oklch(0.7 0.13 25)`), always paired with an icon and text | Exception to D-15: error states need a signal, and colour alone isn't accessible anyway | Accepted, please confirm |
| D-27 | 2026-10-15 | Middleware is `proxy.ts` (Next 16 rename); it refreshes the Supabase session on every navigation | Required by `@supabase/ssr` cookie sessions | Accepted |
| D-28 | 2026-10-15 | Undo-delete = **delay the delete** client-side for 10 s, with no `deleted_at` column | No soft-delete filtering in every query, and no unique-URL clash with deleted rows. If the tab closes mid-undo, the item simply survives (the safe direction) | Accepted |
| D-29 | 2026-10-15 | `/auth/callback` accepts both `code` (OAuth/PKCE) and `token_hash` (email). The magic-link template sends `token_hash` | A magic link requested on the laptop must open on the phone; PKCE alone breaks that | Accepted |
| D-30 | 2026-10-15 | Keep Next 16 **Cache Components** on (scaffold default). Anything that reads cookies or searchParams sits in `<Suspense>` | Static shells prerender, and only the user-specific part streams | Accepted |
| D-31 | 2026-10-15 | The login form gives the **same reply** for invited and unknown emails | Stops the form being used to check who has an account | Accepted |
| D-32 | 2026-10-15 | Focus ring is an **unlayered** `:focus-visible` outline (2 px cream, 2 px offset) that overrides shadcn's ring | shadcn's 50 % ring was invisible against cream buttons | Accepted |
| D-33 | 2026-10-15 | The server Supabase client calls `await connection()` first | Partial Prefetching prerenders cookie data; Supabase's session check reads `Date.now()`, which must run at request time | Accepted |
| D-34 | 2026-10-15 | Google OAuth lives in its own Google Cloud project (`designkit-511717`) and stays in **Testing** while invite-only | Test users = an extra allow-list on top of Supabase invites; no Google app verification needed yet | Accepted |
| D-35 | 2026-10-15 | **Canvas-first workspace with a floating bottom toolbar** containing Add new, search, Filters and zoom controls. Profile control sits at the top right. Supersedes the top-bar layout in DESIGN_SYSTEM §8 | User requested a Figma-like toolbar so the graph has the full canvas | Accepted |
| D-36 | 2026-10-15 | Profile dropdown contains **Profile, Settings and Sign out**. Profile and Settings open simple panels in this first UI pass | User confirmed simple panels. Profile shows account email; Settings describes dark appearance and device reduced-motion preference; editing is not in this pass | Accepted |
| D-37 | 2026-10-15 | Use **lucide-react** for app iconography, sourced from https://lucide.dev/icons/ | Explicit user instruction; already installed, no additional icon library | Accepted |
| D-38 | 2026-10-15 | Build and review the **workspace UI shell before connecting capture and graph data**. Pending operations are visibly labelled or disabled; no sample nodes presented as saved data | User requested creating the UI a little at a time. This does not close Capture or Graph checkpoints | Accepted |
| D-39 | 2026-10-15 | **Wheel/scroll controls graph zoom; the dock has only Reset view**, no +/− or percentage. With no search/filter, Reset fits the entire graph. With active search/filter, it centres and fits matching nodes within the usable viewport | Explicit user revision of D-35. Fit uses current result bounds and padding clear of floating chrome; empty results keep the view stable and show a no-results state rather than zooming to invalid bounds | Accepted |
| D-40 | 2026-10-15 | Link preview and save are **server actions** (`app/app/actions.ts`), not a `POST /api/metadata` route | Same POST endpoint underneath, typed end to end, no fetch boilerplate; auth + rate limit inside each action | Accepted |
| D-41 | 2026-10-15 | Fetch pages ourselves through `lib/safe-fetch.ts` and hand the HTML to open-graph-scraper; thumbnails upload as a **plain insert** (no upsert) | Lets the SSRF guard see every hop; upsert would also need a storage SELECT policy (it failed RLS) and item ids are unique anyway | Accepted |
| D-42 | 2026-10-15 | `/share` is a **route handler** that extracts the link from `url`, `text` or `title` and redirects to `/app?add=…` | X and Instagram put the link in `text`; a redirect needs no page UI | Accepted |

| D-40 | 2026-10-15 | **Lovable-inspired colour is now allowed in the workspace**: soft blue/pink/coral gradient washes, a tinted brand mark and a pale peach/lilac Add button on dark neutral chrome | User supplied a Lovable screenshot and said the UI looked bland. Supersedes the colourless-canvas restrictions of D-15/D-16/D-24 for this workspace treatment. Static CSS gradients use central tokens; populated workspaces reduce the wash to 25% opacity for node readability. No new shader dependency for this static treatment | Accepted |

## Open questions

| ID | Question | Default if you don't answer |
|---|---|---|
| Q-05 | Product **name**: keep "DesignKit"? | DesignKit |
| Q-06 | Install the **taste** and **web-design-guidelines** skills? Neither is on this machine yet | Install before Phase 2 |
| Q-07 | **Gradient hue** for D-24: Duet's orange, or our own brand hue? | Pick in Phase 5 with 3 options side by side |
| Q-08 | Do you have an **AV Estiana licence** (web embedding)? | Fraunces until licensed |
| Q-11 | Does Android Chrome offer **Install** and list DesignKit in the share sheet without a service worker? Needs a real device on a deployed (HTTPS) URL | Test at Checkpoint 2; add a minimal service worker only if install is missing |
| Q-10 | **Email sender:** Supabase's built-in email is for testing only (a few emails an hour, templates locked). Set up custom SMTP (e.g. Resend, free tier) so the magic-link template can be changed? | Defer; use Google sign-in across devices |
| Q-09 | Semantic zoom threshold: the zoom level where dots become thumbnails | Tune at Checkpoint 3 |
