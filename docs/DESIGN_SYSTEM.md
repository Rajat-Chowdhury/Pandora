# DesignKit — Design System

Base: **[Lovable DESIGN.md](https://github.com/VoltAgent/awesome-design-md/tree/main/design-md/lovable)**, **inverted to dark mode**.
Mood: **[meetduet.in](https://meetduet.in/)** (soft mesh gradient + film grain, mono labels).
Texture: **ASCII cards** ([@praveenisomer](https://x.com/praveenisomer/status/2092222962153697540)): images re-drawn as colour-sampled ASCII characters that slowly animate.

**Current direction (D-43):** dark neutral surfaces with Lovable-inspired colour. The workspace can use soft blue/pink/coral washes, a tinted brand mark and a pale peach/lilac Add button. Graph nodes, tag chips and thumbnails retain their own content colours. This supersedes the original colourless-UI rule for the workspace; neutral surface/text tokens stay unchanged.

## 1. What we keep from Lovable

- **Opacity-driven neutrals.** Every grey is one hue at different alpha. Lovable uses `#1c1c1c` on cream; we use **cream `#f7f4ed` on charcoal**.
- **Borders instead of shadows** for containment.
- The **inset-shadow button** as the signature detail.
- **Two weights only:** 400 and 600. Never 700.
- Radius scale: 4 / 6 / 8 / 12 / 16 / 9999 (pills only for icon/action toggles).
- 8 px spacing base; tight inside cards (12–24), generous between sections.
- Negative tracking on display sizes (-1.5px at 60, -1.2 at 48, -0.9 at 36).

## 2. What we change

| Lovable | DesignKit | Why |
|---|---|---|
| Cream bg `#f7f4ed` | Charcoal bg `#121211` | Dark mode |
| Charcoal text | Cream text `#f7f4ed` | Inversion keeps the warmth |
| Blue focus ring | Cream 2 px ring, 2 px offset | No UI colour; still WCAG-visible |
| Camera Plain (commercial) | Geist Sans + Geist Mono + AV Estiana (headings) | D-23; Mono powers ASCII |
| Warm multi-colour hero wash | **Vivid** Duet-style mesh + grain on landing/empty/onboarding **only** | D-24; the working canvas stays flat |

## 3. Tokens

```css
/* app/globals.css: Tailwind v4 @theme */
--bg:            #121211;   /* page, graph canvas */
--surface:       #1c1c1c;   /* panels, cards (Lovable's charcoal) */
--surface-2:     #232322;   /* popovers, sheets */
--fg:            #f7f4ed;   /* primary text (Lovable's cream) */
--fg-82:         rgb(247 244 237 / .82);  /* body */
--fg-60:         rgb(247 244 237 / .60);  /* muted, captions */
--fg-40:         rgb(247 244 237 / .40);  /* interactive borders, placeholders */
--fg-10:         rgb(247 244 237 / .10);  /* subtle borders, dividers */
--fg-04:         rgb(247 244 237 / .04);  /* hover tint */
--fg-03:         rgb(247 244 237 / .03);  /* overlays */
--inset: inset 0 .5px 0 rgb(255 255 255 / .25), inset 0 0 0 .5px rgb(0 0 0 / .4), 0 1px 2px rgb(0 0 0 / .3);
--focus: 0 0 0 2px var(--bg), 0 0 0 4px var(--fg);
```

In code these map onto shadcn's variable names in `app/globals.css`. Opacity steps are Tailwind modifiers (`text-foreground/60`, `border-foreground/40`), not extra tokens. `muted-foreground` is set to 66 %, already bumped for contrast.

Contrast checks to run in Phase 1: `--fg-60` on `--surface` must be ≥ 4.5:1 for body-size text. If it fails, bump to `.66`.

### Buttons
- **Primary:** bg `--fg`, text `#1c1c1c`, radius 6, padding 8/16, `--inset`. Active: opacity .8.
- **Ghost:** transparent, 1px `--fg-40` border, text `--fg`.
- **Surface:** bg `--surface`, no border (toolbars).
- **Icon pill:** radius 9999, `--surface`, `--inset`.

### Cards
- bg `--surface`, 1px `--fg-10` border, radius 12, no shadow. Hover: border goes to `--fg-40` and the ASCII effect runs (§6).

## 4. Typography

| Role | Font | Size / weight / tracking |
|---|---|---|
| Display (landing) | Geist Sans | 60 / 600 / -1.5px, lh 1.05 |
| Display accent (landing) | AV Estiana (fallback Fraunces Italic) | 60 / 400, the Duet move |
| Headings (H1–H3 in app + landing) | AV Estiana (fallback Fraunces) | 36 / 28 / 20, 400, -0.02em |
| Card title | Geist Sans | 16 / 400 |
| Body | Geist Sans | 14–16 / 400, lh 1.5 |
| Labels, meta, counts, kbd | Geist Mono | 11–12 / 400, uppercase, +0.04em |
| ASCII | Geist Mono | 8–12 px cells |

## 5. Colour for content (graph + tags)

Ten root-tag hues in **OKLCH**, equal lightness and chroma, so no hue shouts louder than another on the dark canvas:

```
L 0.74  C 0.14  H ∈ { 25, 60, 95, 140, 175, 210, 245, 280, 315, 350 }
```

- Assigned to new root tags in order, and editable in Filters → Groups.
- **Child tags** keep the root hue and step L by −0.06 per depth level (`a` 0.74 → `a/b` 0.68 → `a/b/c` 0.62).
- **Item nodes** use their primary tag's colour. Untagged items use `--fg-40` (orphans read as grey).
- **Tag nodes** are drawn larger, as a ring. **Item nodes** are drawn as filled dots.
- Edges: `--fg-10`. Highlighted edges: `--fg-60`. Manual links: dashed.

### Semantic zoom (D-22)
| Zoom | Item node renders as |
|---|---|
| Far (< threshold, Q-09) | Coloured dot, labels hidden |
| Near (≥ threshold) | Rounded-square thumbnail (cached `ImageBitmap`), 2 px ring in the primary-tag colour, label below |
| Hover / focus | DOM hover card anchored to the node (see §6) |

Only nodes inside the viewport paint thumbnails; bitmaps load lazily and are cached by item id.

## 6. ASCII language

**Character ramp** (dark → light): ` .:-=+*#%@`

**Renderer (`lib/ascii.ts`):** draw the image to an offscreen canvas at `cols × rows`, read the pixels, map luminance to a ramp index, and paint each glyph in that pixel's own colour. It is same-origin because thumbnails live in our Supabase Storage.

| Where | Behaviour |
|---|---|
| **Graph hover card** (D-22) | The thumbnail stays crisp. Behind it, the card background runs a subtle ASCII shimmer: glyphs sampled from the thumbnail's colours at ~15 % opacity, slowly "breathing" (ramp index offset by `sin(t + x·y)`). Action buttons: Go ↗ · Details · Link. |
| **Grid card hover** | The same shimmer background treatment as the graph hover card, for consistency. |
| **Generated thumbnail** | Domain initials in large ASCII, tinted by the favicon's dominant colour, deterministic per domain. |
| **Empty states** | ASCII illustration over the mesh + grain. Example: "no inspirations yet", with a sparse ASCII constellation. |
| **Loading** | A Mono spinner cycling `⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏`, plus a scanline progress bar `[████░░░░]` for imports. |
| **Success** | A short ASCII burst (`+ * ·` scatter) at the toast origin, 400 ms. |
| **Error** | Glitched ASCII line: the message is shown with 1–2 characters swapped for ramp glyphs, plus a plain-text explanation and a retry action. |
| **Landing hero** | Full-bleed ASCII render of a sample graph over the mesh gradient. |

**Reduced motion:** every ASCII animation becomes a static frame, and hover becomes an instant swap.

## 7. Mesh gradient + grain

**Current implementation, D-49–D-51:** the supplied mark is stored unchanged in `public/brand.svg` and tinted via `.brand-icon` CSS masking. Show only this icon at the graph’s top left, no label/badge. Landing/sign-in keep their text labels and use the same silhouette.

Workspace mesh now uses lazy-loaded `@paper-design/shaders-react` **StaticMeshGradient** in `components/workspace-mesh.tsx`, with palette tokens in `lib/workspace-palette.ts` (Paper’s parser does not accept OKLCH). Soft distortion, subtle grain and the CSS dark upper mask protect text contrast. The shader is stationary, also for reduced motion, with 1× minimum pixel ratio and a 1.5M pixel cap. Without WebGL, keep the CSS backdrop and all controls working. When `library.itemCount > 0`, `.workspace-aura` drops to **10%** opacity. This supersedes the CSS-only treatment and 25% level described historically below.

Only **Add** uses a masked coral/pink conic-gradient border on hover (D-51–D-53). The trail grows to cover the full perimeter once over 800ms, then holds until leave/focus loss. It never loops, captures pointer input or affects layout. Other workspace/tool buttons have normal hover feedback with a faint coral glow, no border-trace pseudo-element. Animate only on hover-capable devices with motion allowed. Keyboard focus retains the cream outline; reduced motion immediately shows Add’s complete stationary accent. Add has no inset box shadow/double edge; its pale fill stays.

**Workspace update, D-43:** use static layered CSS radial gradients from `--workspace-blue`, `--workspace-pink` and `--workspace-coral` in `app/globals.css`. The reference has a dark upper field, blue side glows, and a warm pink/coral lower wash. Preserve dark, high-contrast chrome and cream text. A populated workspace reduces the wash to 25% opacity. Brand and Add colours use `--workspace-lilac`/`--workspace-peach`. No animation or extra package is needed for this treatment. This is a new exception to the earlier working-canvas restriction below; the shader-based landing treatment remains a separate Phase 5 task.

- `@paper-design/shaders-react` `MeshGradient` with grain, **lazy-loaded** and used only on the landing page, onboarding and empty states.
- Palette: **vivid, Duet-style** (D-24). Hue to be picked in Phase 5 (Q-07). This is the one place the UI is allowed colour.
- Grain at 4–6 % opacity, `mix-blend-mode: overlay`.
- It never appears behind the working graph or grid.

## 8. Layout

**Current interaction states (D-62):** common controls use a soft white 8% hover fill over the existing surface, without glow. Selected tabs, open/pressed buttons, checked switch tracks and slider ranges use white; white controls use dark text/thumbs. Add keeps its pastel fill and one-pass border trace on hover only. Keyboard focus uses a thin white 65% outline, 3px offset, with no shadow or orange border. These rules supersede the state colours described in the earlier revisions below. Tokens live in `globals.css` (`--control-hover`, `--control-active`, `--control-focus`).

**D-60 header revision:** no brand icon or wordmark in the graph header. Left-align Popular / Your tags; profile stays right. Active segment uses exactly Add’s peach-to-lilac gradient and dark text. This supersedes the centred layout and brown/coral segment described below; switch and focus accents remain coral. Landing/sign-in keep the supplied brand SVG.

**Current polish, D-55–D-61:** a left-aligned, keyboard-operable Popular / Your tags selector sits opposite the profile. Your tags is the default; Popular is curated resources, presently an explicit coming-soon state. Radix exposes it as a single-selection radio group.

Dock, top selector, profile pill, dock panels and profile menu use `card` at 76% opacity and `backdrop-filter: blur(20px) saturate(1.1)`; unsupported browsers get a solid card fill. All dock panels use `--radix-popover-trigger-width`, so they share the measured dock width at every breakpoint; prior 384/480px widths below are superseded. Profile menu padding is 8px all around, with 4px gaps and fixed row padding/min-height; hover must not shift rows. Sign out uses the destructive token with its LogOut icon.

Add retains the exact same pastel gradient on hover (no gradient-to-solid swap), and limits transitions to opacity/box-shadow to avoid the reported flash. Its one-pass border trace remains. Other buttons get only a subtle 10% coral edge and 6% soft halo. Checked switches and slider ranges use coral; selected top tabs use Add’s pastel gradient (D-60). Shared switches follow the official shadcn Radix implementation with `data-state` selectors, standard sizing and a light foreground thumb (D-61). Disabled switches retain shadcn’s 50% opacity. The global focus treatment is now a coral glow with a dark 2px gap, thin 1px coral core and 16px halo, overriding the older cream outline. Keep it visible on light buttons as well as dark surfaces.

The mesh field is still static-rendered, but its wrapper gently drifts/scales via GSAP over 16 seconds with yoyo repetition. Settings → Background motion pauses it, and system reduced motion always overrides it. The populated 10% intensity remains. See MOTION.md for cleanup and validation.

**D-53 clarification:** the top-right profile control is a 44px-high rounded pill with a circular avatar and chevron to its right. Radix Avatar displays the authenticated account photo (`avatar_url`/`picture`), with Lucide UserRound fallback. The container uses `border-radius: 9999px; corner-shape: round`, an exception to the squircle scale. Only Add fills its border once over 800ms; no continuous looping. Reduced motion immediately shows its complete stationary border.

**Latest interaction update (D-44–D-46):** bottom dock order is **Add new → Search → Filters → Reset view**. Search is a labelled button, not a permanently visible field. Add/Search/Filters open non-modal Radix Popover panels centred 12px above the dock; there is no backdrop and the graph remains interactive. Only one tool panel is open. Panels are at most 65dvh and also capped to available space, with internal scrolling; widths are at most 480px for Add and 384px for Search/Filters, always leaving 12px viewport margins. Profile/Settings keep their existing dialogs. Escape and Close return focus to the original trigger.

Workspace shape tokens override the original radius scale: `--workspace-control-radius: 20px` and `--workspace-panel-radius: 32px`. Apply native `corner-shape: squircle` behind `@supports`, with the same rounded radii as fallback. This includes the dock, tool panels, workspace buttons/inputs, brand mark and profile panels/menu; avatars and switch tracks stay circular. Motion follows [MOTION.md](MOTION.md).

**Current layout: D-35/D-39 supersede the original top-bar sketch below.** The graph owns the full viewport with no persistent toolbar row or sidebar taking canvas space. Brand sits at top left, profile icon at top right. A bordered `bg-card` dock floats at bottom centre, above the mobile safe area: **Add new → search → Filters → Reset view**. Add becomes icon-only on mobile and search contracts to keep the dock inside the viewport. Filters open from the dock; future item detail behaviour remains as specified in FR-20.

Wheel/scroll changes zoom. Reset view uses the Lucide `Maximize` icon with an accessible name. With no search/filter it fits the whole graph; with either active it centres and fits matching nodes, with padding for nodes, labels and floating controls. Empty matches do not change the camera to invalid bounds. The button stays disabled until the Phase 3 graph is connected; no percentage or +/− buttons (D-39).

Profile opens a Radix dropdown containing Profile, Settings and Sign out. Profile and Settings open simple dialogs; Escape closes and returns focus to the profile button. Add and Filters dialogs likewise return focus to their trigger. Settings has no theme switch. Lucide icons (`lucide-react`, default 2px stroke) are the single app icon family; decorative icons have `aria-hidden`, icon-only buttons have accessible names (D-37).

The shell is reviewable at `/tokens#workspace` with a synthetic account and disabled sign-out. `/app` keeps server-side auth checks and real sign-out. Canvas data, search, filtering, zoom, mesh and animated ASCII are pending; the shell explicitly indicates UI preview status (D-38). Capture work added concurrently now connects Add to `components/add-dialog.tsx`; real saves require authentication and are outside the workspace-shell smoke checks.

**Original sketch (historical; superseded by D-35):**

```
┌──────────────────────────────────────────────────────────────┐
│ ◇ DesignKit    [ / Search… ]          Graph | Grid   + Add  ◯│  ← 48px top bar, --fg-10 bottom border
├──────────────────────────────────────────────┬───────────────┤
│                                              │ ▾ Filters     │
│                                              │  search       │
│             force graph canvas               │  Tags     ●── │
│               (flat --bg)                    │  Orphans  ●── │
│                                              │ ▸ Groups      │
│                                              │ ▸ Display     │
│                                              │ ▸ Forces      │
│                                    [− + ⤢]   │               │
└──────────────────────────────────────────────┴───────────────┘
 Click a node: the detail panel replaces the filters panel (Esc goes back).
 Mobile: the filters panel becomes a bottom sheet; the top bar collapses to icons.
```

## 9. Review gates

Before any UI PR merges:

1. Web Interface Guidelines checklist (skill) passes.
2. Taste skill review: no generic AI look (no purple gradients, no emoji icons, no centred-everything).
3. Keyboard-only walkthrough of the changed flow.
4. Reduced-motion check.
