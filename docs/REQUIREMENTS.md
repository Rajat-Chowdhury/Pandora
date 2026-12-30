# Pandora — Requirements (Draft v0.1)

> Status: **Draft** · Last updated 2026-10-15> Every change to scope goes through `docs/DECISIONS.md` first.

## 1. Problem

Designers save inspiration the moment they see it — a component library on X, a motion study on Instagram, an ASCII experiment on Dribbble. Saving is instant. **Finding it again is not.** Hundreds of links pile up across bookmarks, DMs-to-self and screenshots, with no structure and no visual memory of what each one was.

## 2. Product in one line

A dark, content-first **visual graph of your design inspirations** — save a link in seconds, tag it, and find it again by seeing how it connects to everything else (Obsidian graph view, built for designers).

## 3. Target user

- **Primary:** a product/UI designer (you) who collects inspiration daily, mostly on mobile while scrolling, and retrieves it on desktop while designing or prompting Claude/v0/Lovable.
- **Secondary (later):** other designers. Sign-up is open (D-195). The data model is multi-user from day one. Sharing and collaboration are out of scope for v1.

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
- AI/LLM tagging (planned as Phase 7, `docs/LLM_TAGGING.md`; v1 tags are manual, D-47)
- Paid screenshot services
- Light mode
- Native mobile app (PWA covers it)

## 6. Functional requirements

### 6.1 Auth
- FR-1 Sign up and sign in with **Google, GitHub and Dribbble OAuth** (Better Auth; D-345/D-348/D-438). Dribbble uses an email-optional custom OAuth2 provider with read-only public profile access. Email/password signup, sign-in and recovery are paused in the public UI and the hosted Email provider is disabled. Existing accounts/data and the email implementation remain for later restoration.
- FR-2 Every row is owned by one user; Row Level Security enforces it.
- FR-2a Sign-up is **open** (D-195, supersedes invite-only D-25). New accounts go through a one-time onboarding (name, profile picture, AI, interests) before the graph (D-196).
- FR-2b Landing, sign-in and signup remain accessible with an existing OAuth session, including unfinished onboarding. Use browser Back and a left Pandora home logo instead of an explicit Back control; entering the private workspace still requires completed onboarding (D-347/D-352).
- FR-2c Onboarding and Profile show the verified OAuth provider/account above the portrait. Offer sixteen unique DiceBear Gaze/Pastel Wall choices: a 52px swipeable row on phones, up to eight columns on desktop, with a checked selection overlay. Selector images are static; only the selected portrait animates. Gaze is the only supported avatar style, including existing profiles (D-350/D-352).
- FR-2d Onboarding scrolls its faded content body while its completion action remains visible on phones and short screens. On roomy desktops the action follows the interests. The selected portrait's eyes follow a nearby mouse, respecting reduced motion (D-349/D-354).

### 6.2 Capture
- FR-3 **Paste URL:** a global "Add" (⌘K / `N`) accepts a URL, fetches metadata (title, description, og:image, favicon, site name) server-side, shows a preview, suggests tags, saves.
- FR-4 **Mobile share sheet:** installable PWA registered as a Web Share Target. Sharing a link from X/Instagram/Chrome opens the Add sheet pre-filled. *(Android Chrome only — iOS Safari does not support web share targets; iOS users paste.)*
- FR-5 **Bulk import:** paste many URLs (one per line), upload a browser bookmarks HTML export, or a CSV (`url,tags,note`). Imports are queued and fetched with progress shown; failures listed, never silently dropped.
- FR-6 Duplicate URL detection (normalised URL) — offer to open the existing item instead.

### 6.3 Items
- FR-7 An item = URL + title + description + thumbnail + favicon + site name + note + tags + manual links + created date.
- FR-8 Edit / delete. Delete hides the item at once and only sends the delete after a 10 s undo toast expires (D-28).
- FR-9 **Thumbnail:** og:image if available, copied into our storage (avoids link-rot and CORS). If none → **generated ASCII placeholder** seeded by domain. Cards and zoomed-in nodes also show ASCII while thumbnails load: saved-image samples preserve the content’s colours; unavailable samples use neutral ASCII. Motifs vary by inspiration and stay stable across loading/hover (D-160/D-161). Zero paid services.
- FR-10 Clicking "Open" goes to the original URL in a new tab (`rel="noopener noreferrer"`).

### 6.4 Tags (hierarchical)
- FR-11 Items can have **multiple tags**.
- FR-12 Tags are **nested paths** — `components/buttons/animated` creates the chain `components → buttons → animated`, each a node in the graph (branching tree).
- FR-13 Each **root tag** gets a colour from a curated palette; child tags inherit the root hue in lighter/darker steps. Colours are editable.
- FR-14 An item's node colour = colour of its **first (primary) tag**; reorderable.
- FR-15 **Manual tagging** with autocomplete from existing tags (D-47). **LLM auto-tagging** is planned in `docs/LLM_TAGGING.md` (D-48).
- FR-15a **Duplicate-tag guardrails** apply to every new tag, typed or AI: plurals and casing normalised, aliases map synonyms to one canonical tag, near-identical spellings offer the existing tag, and merging two tags records an alias (Q-15).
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

### 6.7 Grid view (temporarily hidden, D-151)

The workspace currently exposes only the graph. Alternate-view controls and G shortcut are hidden; legacy grid URLs render the graph. Graph search has previous/next result navigation with position/total. Grid implementation is retained for later.
- FR-24 Card grid of the same filtered set with thumbnails. Same filters/search.
- FR-25 Fully keyboard and screen-reader navigable — this is the accessible equivalent of the canvas graph.

### 6.8 States
- FR-26 Empty, loading, success, and error states all designed — ASCII-styled, with the mesh-gradient + grain treatment on empty/onboarding states.

### 6.9 Workspace layout (D-35–D-38)
- FR-27 The graph occupies the full workspace canvas. A floating bottom toolbar holds Add new, search, Filters and one Reset view button. Wheel/scroll zooms; no +/− buttons or percentage display (D-39). Reset fits all nodes when search/filter is inactive, or centres and fits matching nodes when active. Fit respects viewport padding and floating controls; empty results show a no-results state without invalid camera movement.
- FR-28 A profile icon at the top right opens a keyboard-accessible dropdown: Profile, Settings and Sign out. Profile and Settings open simple panels; Sign out uses the existing auth action.
- FR-29 App iconography uses `lucide-react`. The initial workspace shell may precede the graph/capture implementation, with pending controls clearly labelled or disabled.
- FR-30 The workspace uses the supplied Lovable reference for soft blue, pink and coral background washes, dark floating controls and a pastel Add action (D-43). Colour is permitted beyond content. A populated graph reduces the wash intensity to protect node readability; gradients stay static and all colours use shared CSS tokens.
- FR-31 Workspace components have rounder squircle corners (D-44), with a rounded fallback in browsers without native corner-shape support.
- FR-32 Search is an always-visible composer. Enter or Send submits; typing only edits the draft, and clearing resets the search. Shift+Enter inserts a newline; wrapped/multiline drafts grow and offer expand/collapse. Add and Filters open a non-modal panel above the dock; the graph remains reachable and the draft survives closing a panel (D-45/D-173).
- FR-33 Follow the GSAPify-inspired motion plan in `docs/MOTION.md` (D-46). Animate transform/opacity, clean up on unmount and show static final states with reduced motion.
- FR-34 Use the supplied SVG as the temporary brand mark. The graph header is icon-only with an accessible name (D-49).
- FR-35 Use a library mesh gradient: vibrant for an empty workspace and a faint 10% glow with saved items. Keep a safe CSS fallback if WebGL is unavailable (D-50).
- FR-36 Only Add traces its border with coral/pink colour; other workspace/tool buttons use simple hover with a subtle coral glow. Remove Add’s double inset edge, preserve visible keyboard focus, and disable tracing motion with reduced motion (D-51/D-53).
- FR-37 Add’s hover trail covers the entire border once over 800ms, holds while hovered/focused, and resets on leave. It never loops. The 44px-high profile trigger is a fully rounded pill containing an account avatar and a chevron on the right; show UserRound if no photo is available (D-52/D-53).
- FR-38 Popular / Your tags toggles a curated launch catalogue plus approved monthly community discoveries versus the private graph. Discovery participation is off by default; only eligible future independent saves count. A private monthly shortlist of up to twenty resources with at least five independent savers is manually reviewed in Supabase. Approved public metadata can publish; private notes/titles/tags and identities never do. Curated resources remain the launch and empty/error fallback (D-368; supersedes D-55's pending state).
- FR-39 Dark chrome has a frosted blur with a solid fallback. Dock tool panels match the dock’s width; profile menu has uniform inset spacing, stable hover bounds and red Sign out (D-56).
- FR-40 Add’s fill stays stable on hover; non-Add hover glows are subdued. Checked controls and keyboard focus use coral, with a visible focus glow that remains legible on light controls (D-57/D-59).
- FR-41 The mesh gently drifts, with a Background motion setting to pause it and automatic reduced-motion handling (D-58).
- FR-42 The graph header has no brand icon/text. Popular / Your tags sits at the left, profile at the right; the selected segment matches Add’s pastel gradient (D-60).

- FR-43 Populated libraries use a darker flat canvas with no full-screen mesh. A localized blue/pink/coral mesh wash appears behind the dock only while Add or Search is open, and disappears on close or switching to other tools. Empty libraries retain the mesh (D-71/D-72). This supersedes FR-30/FR-35 populated wash guidance.

- FR-44 Dock wash is subdued and uneven, with gentle task-like drift; active/open controls use subtle grey, including while hovered. Focus never outlines whole cards/menus, and keyboard controls keep a visible indicator (D-77).
- FR-45 Profile menu provides JSON, CSV and Markdown graph exports, including tags and manual connections. Export is authenticated, uncached and isolated by RLS; secrets and thumbnail binaries are excluded (D-78).

- FR-46 Canvas activity wash must be noticeable and include a crisp, decorative ASCII texture (+, :, .) over the multicolour mesh. Keep the uneven localized fade, motion pause and reduced-motion fallback (D-80).

- FR-47 Checked switches/toggles/checkboxes and selected tag tabs share a soft mesh-derived gradient accent. Selected hover stays readable; open tool buttons remain grey (D-76).

- FR-48 Empty personal canvas presents a central design-link composer. Submitting a valid URL opens the existing Add preview/tag/save flow with the link filled in. Popular remains its own curated graph (D-79).

- FR-49 Bottom activity glow uses the smooth blue/cyan Gemini talk reference with no ASCII texture; empty-state colours and control accents stay as approved (D-83, supersedes FR-46).
- FR-50 Node preview cards are 288px wide where space permits, with comfortable padding and viewport containment/internal scrolling (D-84).

- FR-51 Bottom glow stays continuous behind the toolbar with no central gap. During pending canvas work it forms liquid waves; when work ends it becomes static. Reduced motion and Background motion off pause both shader and wrapper movement (D-85).

- FR-52 Search keystrokes must not reset glow transforms or flash a dark patch. Upper glow edge is softly wavy and gently dynamic; the lower glow stays continuous behind the toolbar. Motion preferences remain respected (D-87).

- FR-53 Dock glow uses a blurred SVG with stationary X coordinates and gently changing peak heights; no lateral drift. Its continuous fill stays behind the toolbar (D-88, supersedes FR-51 motion).
- FR-54 Search card appears with its existing entrance; dock glow waits 400ms before smoothly rising/fading. Closing has no delay. Motion preferences remain respected (D-89).

- FR-55 Bottom glow blends three independently moving, softly blurred wave layers using the approved blue/pink/coral mesh palette. Motion stays anchored horizontally; retain the 400ms entrance delay and reduced-motion/Background motion controls (D-91).

- FR-56 Dock glow is visible only while canvas work is pending, including submitted AI search, adding/saving/tagging/importing, Popular loading and queued sync. Editing a search draft or opening a tool alone never activates it; completion/error clears it (D-110/D-173).
- FR-57 AI provider/model dropdowns use the shared shadcn Select, with dark menu styling and keyboard selection (D-111).

- FR-58 Empty composer is a single rounded row with inline transparent field, plus and submit actions (D-122).
- FR-59 Filters hide Forces and Reset inside a keyboard-accessible Advanced collapsible, closed initially and preserving values (D-123).
- FR-60 Add/Search use matching round composer toolbars, compact AI tooltip icons, smooth dock switching and no field hover fill (D-124).
- FR-61 Node cards hide their action footer during tag editing, remove More details, and offer icon-only Delete with 10s Undo before commit (D-125).
- FR-62 Main Add text accepts explicit #tag/path shorthand for all links in the submission, without a separate extra-tags field (D-126).

- FR-63 Filters and Fit to screen remain visible alongside Send while drafting, in compact and multiline layouts, without submitting or losing the query (D-173). Unavailable AI uses Cloud Alert with the existing status tooltip (D-127).
- FR-64 Switching regular/Add/Search toolbars animates width only, with an optional opacity fade and no vertical movement (D-128).

- FR-65 Tag mode expands the composer with the draft text above and a #tag entry/chip row below. Existing-tag suggestions support mouse and keyboard; Enter commits a canonical chip. Toggling mode keeps the draft and committed tags (D-129).
- FR-66 The unavailable-AI status hint includes an accessible Enable AI in Settings action, preserving the Add draft (D-130).

- FR-67 Signed-in users can submit feedback from the profile menu to Pandora’s database, with a 2,000-character limit, clear submission status and private insert-only access (D-158).
- FR-68 AI Settings lists connections as cards with status chips, model dropdowns, Test, icon-only Remove and fallback order controls. Add new inserts a provider/key/Save setup card within the list; Cancel clears its key and failed saves retain the draft (D-183).
- FR-69 Settings headings render immediately. Pending AI connections, models and actions use Neon Drift; remembered connection cards in the current tab show Connecting until saved status refreshes. Background motion includes accessible helper text describing its effects (D-187).

## 7. Non-functional requirements

| Area | Requirement |
|------|-------------|
| Performance | Graph smooth (≥ 50 fps) at 2,000 nodes on a mid laptop; first load < 2.5 s LCP |
| Accessibility | WCAG 2.2 AA; full keyboard support; `prefers-reduced-motion` stops ASCII/graph animation; grid view as non-canvas equivalent |
| Security | RLS on every table; metadata fetcher blocks private/loopback IPs (SSRF), times out at 5 s, caps body size; no secrets on client |
| Privacy | PostHog page views, content-free save/search/bulk-add events and redacted browser errors (D-367/D-378); exclude localhost/loopback, respect browser opt-out and DNT/GPC; no interaction autocapture, session replay, console/network details or account identification; user data exportable as JSON |
| Reliability | Imports resumable; no data loss on failed fetch (item still saves with placeholder) |
| Responsiveness | Works at 360 px wide; graph usable with touch (pinch/drag) |
| Code quality | Ponytail rules: smallest complete change, public libraries over custom code, no speculative abstraction |

## 8. Open questions

Tracked in `docs/DECISIONS.md → Open questions`.

### Launch abuse controls (D-369)

Authenticated API and direct database writes enforce 1,000 retained links/account, 200 new links per UTC day, 1,000 tags and aliases, ten tags/link and 5,000 manual connections. Metadata previews allow thirty/minute. Expensive operations require fixed shared policies and refuse unavailable protection. Pandora AI reserves its sixty daily UTC uses atomically, releases failures and includes one JSON repair; AI search has no per-minute quota. Shared in-flight leases bound sixty simultaneous calls across providers; personal keys do not consume Pandora allowance. Server-only thumbnail capture verifies item ownership and produces bounded WebP files. Exports, thumbnail processing and mutations are bounded. Existing data is preserved, with deletion available at capacity. See SECURITY_HARDENING.md for implementation, verification and rollout boundaries.

### Mirrored tabs and stoppable work (D-370)

Same-account tabs on one browser origin mirror saved-content refreshes, Add drafts and tags, manual previews, search drafts/results, filters and graph camera. Transient state is in memory and field edits use last-writer-wins. Add/manual preview/search expose Stop in place of Send; an account-wide database lock rejects another Add until completion or cancellation cleanup. Stop preserves committed links. Atomic cancellation versus shared-AI settlement decides charging: a stop before charge releases the use; an already charged answer remains charged. Personal provider billing is external. See WORKSPACE_OPERATIONS.md for recovery, scope and rollout limits.

### Resilient workspace (D-371)

Completed sessions enter the graph directly. Resource edits survive interrupted connections in account-scoped storage, sync with database-enforced per-field last-edit ordering and report pending/reconnecting state. Loaded libraries support conservative local search and bounded private semantic-result caching without charging hits. Retag and feedback use the shared breathing mark, feedback confirms success, phone node drags pan, and mobile dialogs use available height. See RESILIENT_WORKSPACE.md for queue bounds, conflict semantics, session settings, rollout and verification limits.

### Retag cancellation and consistent dropdowns (D-372)

Retagging displays a prominent breathing Pandora mark and supports clicking the same control again to cancel. Cancellation uses the owned operation/charging protocol and prevents tag replacement after the stop wins the database lock. Account and resource dropdowns share menu components and concentric corner spacing.

### Landing recovery and compact AI controls (D-373)

Keep the original compact AI controls with clear, clickable running labels. Landing gradients remain dark/readable during GPU interruptions and recover after Privacy/back navigation; use subtle static fractal grain. AI included is reachable from desktop and mobile section navigation.

### Sign-out progress and tunable grain preview (D-374)

Show immediate Signing out progress with the shared breathing mark. Keep error recovery accessible and make the 404 code large glass type without the Page not found eyebrow. Expose landing grain sliders in a separate preview; do not finalize the live grain setting until the user chooses it.

### Approved gradient grain (D-375)

All shared mesh and card hover gradient surfaces use static 20%/200px fractal grain, including onboarding/auth, empty states, landing aurora/footer and error/404 recovery. Preserve masks and reduced motion; the populated graph canvas stays flat.

### Flat glass recovery code (D-377)

Use the app Display 60 Inter 400 font for a large, flat translucent white 404 with subtle cool tint and soft edge scattering. No extrusion, pointer tracking or dedicated WebGL renderer. Keep the existing background mesh and reduced-motion support. The nested-tags feature card static light spill retains approved grain independently of hover.

### Demo startup and recovery reflection (D-379)

The hero sample shows a local static graph without spinner/loading copy until its interactive layout is ready. The flat 404 has a slight edge reflection following the actual background mesh, frozen for reduced motion; retain no pointer response or 3D extrusion.

### Footer links (D-380)

Footer copyright/legal links align left and icon-only LinkedIn/Portfolio links align right. Both temporarily use a circular white LinkedIn glyph; Portfolio icon awaits the user's replacement. No pill chrome or visible labels; preserve accessible names, safe external tabs, focus visibility and mobile wrapping.

D-381 footer refinement: desktop legal links left/copyright centered/social icons right; mobile rows social, legal, copyright, all centered. Legal hover/focus matches header navigation. Social glyphs fill 36px square containers matching legal button height; no social pill chrome.

D-382/D-383: avatar choices wrap on phones without horizontal scrolling/clipping; Portfolio uses a white heart. Undo actions show an expiry-synchronized shrinking bar with reduced-motion steps, preserving existing action duration and pause/deletion semantics.

D-384–D-386 supersede earlier provisional choices: Portfolio is a white circle with transparent heart cutout. Phone avatars retain horizontal swipe/keyboard scrolling with a hidden scrollbar, complete fitted columns at rest and padded rings; desktop remains eight columns. Discovery copy is concise while preserving consent, exclusions, privacy and opt-out facts.

Notification presentation (D-388): all transient toasts and persistent workspace status notices share round geometry, spacing, typography and action treatment. Undo countdowns stay attached to the toast bottom while hovering, without changing expiry semantics.

D-389 supersedes earlier bare/cutout footer icon choices: LinkedIn and Portfolio use rounded outlined icon-only buttons with centered filled symbols. Countdown toast actions are solid white with dark text.

D-390: toasts sit 12px above the current toolbar/composer without overlapping it; spacing follows phone wrapping and expanded content. Footer social icons have LinkedIn and Portfolio hover labels.

D-391: OAuth errors on sign-in/signup appear in the shared bottom toast, with a red border, icon and text, rather than an inline form warning.

D-392–D-394: hover help uses the shared arrow tooltip while preserving image alternatives and accessible labels. Every toast has a relevant icon and shrinks to content within its viewport cap. Phone avatar gutter bleed applies only to Profile, onboarding keeps its own inset and five choices stay within the existing size range, and desktop remains eight columns.

D-395/D-396 supersede D-392 for the Add/Search toolbar and favourite hearts: no hover help on those controls; keep their accessible names and preserve AI status hints. Social/account/status hover help retains the shared tooltip.

D-397: ghost buttons suppress title-based hover hints app-wide, preserving accessible names; explicit AI status and social link hints remain.

D-398 adds one toolbar exception: Fit all nodes/current matches uses a shared tooltip after one second of hover.

D-399: phone onboarding avatar choices also extend into their own 16px side gutters; Profile retains 24px gutters and desktop remains unchanged.

D-400/D-401: phone onboarding scroller reaches actual viewport edges with avatar-column size caps, and all content-sized toasts are horizontally centered on phone as well as desktop.

D-402: OfflineSync feedback shares the bottom-center toast stack; no top offline banner. Maintain one persistent status per sync state, with Retry where applicable; simultaneous messages stack with an 8px gap.

D-403: timed toast countdowns use the shared brand gradient.

Landing demo isolation (D-405): `/` always shows the checked-in sample graph for signed-in and signed-out visitors. Account edits, deletes, offline queues and synchronization never provide its nodes; sample changes require a manual source edit. Authentication remains required for `/app`.

Processing review (D-406): `/tokens/glow` uses the shared graph and composers to demonstrate pending Add/search and their completed results without account mutations or AI usage. Recovered pending operations retain the same dock glow as newly started operations.

D-407: Online AI hover text is AI is online. Tag, Stop, Filter, Fit view, Close and backward result/review controls use the shared tooltip after a full second on each hover. Keep native titles suppressed and existing action/accessibility behavior. Add, favourites and provider-removal ghost buttons retain their prior quiet behavior.

D-408: Landing must not advertise browser bookmark or CSV file import while no upload entry point exists. Retain supported bulk pasting and export functionality.

D-409: The phone landing feature grid uses a varied two-column composition with wide graph, tag, search and export cards and paired compact feature cards; desktop styling remains unchanged.

D-410: Install/Share suggestion cards use the approved eligibility thresholds, one-per-visit rule, 14-day separation across kinds, 15 seconds of idleness and 30/60-day snoozes. Account preferences persist separately from analytics, installation preferences stay per browser/device, and unavailable persistence suppresses cards. Opening Share stops future share prompts; standalone/appinstalled suppresses Install. Retire the old five-link prompt. Apply the new workspace_messages migration before activation.

D-411: Footer socials are introduced by Find me on; preserve icon links, tooltip names and responsive alignment.

D-412/D-414: Pending capture uses the dock aura without visible reading/tagging text or a duplicate progress bar, retaining screen-reader status. Bottom toast stacks expand whenever a countdown/Undo toast is present, then return to collapsed mode after the last timed action leaves; presentation alone must not pause countdowns.
