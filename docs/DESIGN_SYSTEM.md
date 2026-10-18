# Pandora — Design System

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

| Lovable | Pandora | Why |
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

- Assigned to new root tags in order, and editable in Filters → Groups. **Past ten roots (D-156)** each new root gets a fresh hue stepped by the golden angle (137.5°) at the same L and C, so colours never repeat.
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

**Expanded tag mode (D-129/D-130):** keep Add text in the top row; toggle a chip/combobox row below with the tag button. Use the same muted pill chips, root-colour dots and canonical tag paths as the graph. shadcn/cmdk suggestions open upward at the bottom of the canvas; Enter selects/creates tags. Preserve drafts and committed tags on toggling. Expanded container uses 28px corners. AI unavailable opens an interactive status popover with Enable AI in Settings; keyboard activation and hover are supported.


**Latest toolbar refinement (D-127/D-128):** Search includes Filters, which opens a nonmodal popover while the query remains in place. AI unavailable uses Lucide CloudAlert; available uses Sparkles. Switching animates width and opacity only, with no vertical transforms. Toolbars/composers share a 58px baseline height. D-128 supersedes the vertical reveal below.


**Current composers/cards (D-122–D-126):** empty starter and dock Add/Search use fully round pills with transparent fields and round buttons. Close leads dock composers; Add uses a trailing tag icon inserting #. AI availability is a sparkle/slashed sparkle with tooltip; only real progress/errors use status text. Shell width transitions 22rem→42rem over 320ms, content fades/rises over 220ms; reduced motion is immediate. Search has no hover fill. Forces are under default-closed Advanced. Node footer hides while editing tags; Delete is icon-only with an Undo toast; More details is removed.


**Current activity trigger (D-110):** dock glow follows data-loading only, including search debounce/AI search, capture work, Popular loading/save and queued sync/on-open processing. Idle open panels have no glow. Preserve 400ms delay and layered motion. **AI selectors (D-111):** shared shadcn/Radix Select uses dark popover and workspace-menu tokens, standard keyboard navigation and a selected checkmark.


**Current layered glow (D-91):** three separately blurred SVG paths reuse workspace blue, pink and coral tokens. A continuous base and translucent radial colour layers create a soft mesh; independent 3.8/2.7/3.3s peak morphs add fine motion. Keep X positions fixed and the existing 400ms delayed entrance. This replaces the single blue/cyan path below; empty mesh, controls and motion preferences stay unchanged.


**Current dock motion (D-88/D-89, supersedes the dock implementations below):** blurred inline SVG, gradient from shared blue/cyan tokens, continuous lower fill. Only path peak heights animate (3s sine segments); all X coordinates stay fixed. No shader, sliding mask or ASCII in the dock glow. Preserve the card entrance, wait 400ms, then fade/rise over 900/1400ms. Exit has no delay. Keep the SVG mounted to preserve phase and retreat; idle opacity is zero. System reduced motion and Background motion off disable animation/transitions. Empty canvas retains its Paper mesh.


**Stable wavy shoreline (D-87):** GSAP lifecycle depends only on mount, motion preference, WebGL support and dock variant; never query/busy state. The open-tool field flows at .12 speed and accelerates to .65 during work without resetting its clock. Dock palette contains blue/cyan only, no navy hole. Remove the dock drop shadow. `public/dock-wave-mask.svg` defines a soft continuous upper wave and fully filled bottom; GSAP eases its mask position over 8s without reintroducing the two-hill gap. Motion off/reduced motion stop all movement.

**Shoreline reveal (D-86):** the dock light gently washes upward from 80px below its settled position over 1400ms with an eased 900ms fade; close reverses it. Keep the outer decorative layer mounted so CSS can interpolate. Only the active shader mounts; idle populated canvases have no GPU field. Reduced motion and Background motion off show/hide immediately.

**Continuous loading waves (D-85):** replace the two-lobed mask with one vertical fade so light is connected behind the toolbar. The blue/cyan dock field uses Paper MeshGradient at speed .65 only during real canvas work, capped at 400k pixels; open idle tools keep speed zero. Preview/save/import/AI-tagging, Popular load/save and deferred local search drive the loading flag. Motion off/reduced motion stop shader and GSAP motion. Empty-state StaticMeshGradient remains unchanged.

**Current glow/card revision (D-83/D-84):** dock activity glow is smooth blue/cyan, no glyph texture or grain, 320px high at 90% opacity with the uneven fade and gentle field drift. Dock colours live in `DOCK_GLOW_COLORS`, CSS fallback uses shared blue/cyan tokens. Empty-state mesh/control accents stay unchanged. Node preview cards use 288px width, 12px padding and spacing, capped to canvas bounds with 12px margins and internal scrolling. This supersedes the ASCII dock treatments described below.

**Stationary texture (D-81):** GSAP moves only the mesh field. The ASCII mask stays fixed; its backdrop brightness/saturation treatment reveals the passing light through glyph shapes. It has no transform or independent animation. This supersedes the shared moving texture described in D-80.

**Empty composer (D-79):** replace the personal empty illustration/copy with “What inspired you?”, a short link prompt and a wide dark squircle composer. Use shadcn Input, accessible URL label, browser URL validation, and an accent arrow submit button. The form fits 360px layouts and opens the existing dock capture flow; no extra suggestions or fake links.

**Shared accent (D-76):** checked switches/checkboxes, pressed toggles, slider ranges and selected tag tabs use `--control-accent`: the soft peach-to-lilac gradient from existing mesh-adjacent pastel tokens. Use dark thumbs/checks/text; tab hover preserves its selected fill and contrast. Open Search/Profile controls stay grey. This supersedes white checked controls and grey selected tabs.

**Activity texture (D-80):** populated Add/Search wash uses 55% opacity and a 280px layer, with the existing uneven fade. The mesh alone blurs; a separate crisp tiled ASCII mask (`public/task-ascii.svg`, + / : / .) gets a lilac/pink/peach tint at 60% opacity within the wash. Both move together via the existing GSAP wrapper and become static under reduced motion or Background motion off. This supersedes D-77’s overly faint 28% wash. Pattern is decorative, hidden from assistive tech and pointer-transparent.

**Current polish (D-77):** dock wash opacity is 28%, height 250px/bottom -90px, with two unequal mask peaks and 6-second GSAP drift. It must not become a uniform luminous bar. Reduced motion/Background motion pause apply. Open/selected buttons and tabs use `--control-selected` (white 12% over dark chrome), with foreground text and identical active-hover treatment. Checked switches stay white. Focus selectors apply only to interactive elements: buttons retain a thin keyboard outline, inputs change border, menu rows use highlight; cards/menus themselves get no extra outline. Supersedes the white open/tab states and stronger wash below.

**Dock wash revision (D-72):** reuse the empty-state Paper mesh/palette behind the dock during populated Add/Search. Crop it to a 320px layer extending 100px below the canvas, blur 24px, fade vertically from transparent to visible, opacity 65%. This replaces D-71’s circular orange radial gradient with an uneven blue/pink/coral wash. Idle populated libraries still mount no mesh. Background motion and reduced motion apply to both mesh presentations.

**Populated canvas revision (D-71):** `--workspace-canvas` is a darker neutral field; saved libraries never mount the Paper mesh. The only ambient colour is a decorative, pointer-transparent coral radial glow confined to the bottom 220px behind the dock while Add/Search is open. Other tools and idle populated canvases have no glow. Empty libraries retain the original mesh and motion setting. This supersedes all populated 10% mesh references below.

**Current interaction states (D-62):** common controls use a soft white 8% hover fill over the existing surface, without glow. Selected tabs, open/pressed buttons, checked switch tracks and slider ranges use white; white controls use dark text/thumbs. Add keeps its pastel fill and one-pass border trace on hover only. Keyboard focus uses a thin white 65% outline, 3px offset, with no shadow or orange border. These rules supersede the state colours described in the earlier revisions below. Tokens live in `globals.css` (`--control-hover`, `--control-active`, `--control-focus`).

**D-60 header revision:** no brand icon or wordmark in the graph header. Left-align Popular / Your tags; profile stays right. Active segment uses exactly Add’s peach-to-lilac gradient and dark text. This supersedes the centred layout and brown/coral segment described below; switch and focus accents remain coral. Landing/sign-in keep the supplied brand SVG.

**Current polish, D-55–D-61:** a left-aligned, keyboard-operable Popular / Your tags selector sits opposite the profile. Your tags is the default; Popular is curated resources, presently an explicit coming-soon state. Radix exposes it as a single-selection radio group.

Dock, top selector, profile pill, dock panels and profile menu use `card` at 76% opacity and `backdrop-filter: blur(20px) saturate(1.1)`; unsupported browsers get a solid card fill. All dock panels use `--radix-popover-trigger-width`, so they share the measured dock width at every breakpoint; prior 384/480px widths below are superseded. Profile menu padding is 8px all around, with 4px gaps and fixed row padding/min-height; hover must not shift rows. Sign out uses the destructive token with its LogOut icon.

Add retains the exact same pastel gradient on hover (no gradient-to-solid swap), and limits transitions to opacity/box-shadow to avoid the reported flash. Its one-pass border trace remains. Other buttons get only a subtle 10% coral edge and 6% soft halo. Checked switches and slider ranges use coral; selected top tabs use Add’s pastel gradient (D-60). Shared switches follow the official shadcn Radix implementation with `data-state` selectors, standard sizing and a light foreground thumb (D-61). Disabled switches retain shadcn’s 50% opacity. The global focus treatment is now a coral glow with a dark 2px gap, thin 1px coral core and 16px halo, overriding the older cream outline. Keep it visible on light buttons as well as dark surfaces.

The mesh field is still static-rendered, but its wrapper gently drifts/scales via GSAP over 16 seconds with yoyo repetition. Settings → Background motion pauses it, and system reduced motion always overrides it. The populated 10% intensity remains. See MOTION.md for cleanup and validation.

**D-53 clarification:** the top-right profile control is a 44px-high rounded pill with a circular avatar and chevron to its right. Radix Avatar displays the authenticated account photo (`avatar_url`/`picture`), with Lucide UserRound fallback. The container uses `border-radius: 9999px; corner-shape: round`, an exception to the squircle scale. Only Add fills its border once over 800ms; no continuous looping. Reduced motion immediately shows its complete stationary border.

**Latest interaction update (D-44–D-46):** bottom dock order is **Add new → Search → Filters → Reset view**. Search is a labelled button, not a permanently visible field. Add/Search/Filters open non-modal Radix Popover panels centred 12px above the dock; there is no backdrop and the graph remains interactive. Only one tool panel is open. Panels are at most 65dvh and also capped to available space, with internal scrolling; widths are at most 480px for Add and 384px for Search/Filters, always leaving 12px viewport margins. Profile/Settings keep their existing dialogs. Escape and Close return focus to the original trigger.

Workspace shape tokens override the original radius scale: `--workspace-control-radius: 20px` and `--workspace-panel-radius: 32px`. Apply shared `--workspace-corner-shape: superellipse(1.6)` behind `@supports` (D-144: visual approximation of requested 60% iOS smoothing, not a direct Figma percentage conversion), with the same rounded radii as fallback. This includes the dock, tool panels, workspace buttons/inputs, brand mark and profile panels/menu; avatars and switch tracks stay circular. Motion follows [MOTION.md](MOTION.md).

**Current layout: D-35/D-39 supersede the original top-bar sketch below.** The graph owns the full viewport with no persistent toolbar row or sidebar taking canvas space. Brand sits at top left, profile icon at top right. A bordered `bg-card` dock floats at bottom centre, above the mobile safe area: **Add new → search → Filters → Reset view**. Add becomes icon-only on mobile and search contracts to keep the dock inside the viewport. Filters open from the dock; future item detail behaviour remains as specified in FR-20.

Wheel/scroll changes zoom. Reset view uses the Lucide `Maximize` icon with an accessible name. With no search/filter it fits the whole graph; with either active it centres and fits matching nodes, with padding for nodes, labels and floating controls. Empty matches do not change the camera to invalid bounds. The button stays disabled until the Phase 3 graph is connected; no percentage or +/− buttons (D-39).

Profile opens a Radix dropdown containing Profile, Settings and Sign out. Profile and Settings open simple dialogs; Escape closes and returns focus to the profile button. Add and Filters dialogs likewise return focus to their trigger. Settings has no theme switch. Lucide icons (`lucide-react`, default 2px stroke) are the single app icon family; decorative icons have `aria-hidden`, icon-only buttons have accessible names (D-37).

The shell is reviewable at `/tokens#workspace` with a synthetic account and disabled sign-out. `/app` keeps server-side auth checks and real sign-out. Canvas data, search, filtering, zoom, mesh and animated ASCII are pending; the shell explicitly indicates UI preview status (D-38). Capture work added concurrently now connects Add to `components/add-dialog.tsx`; real saves require authentication and are outside the workspace-shell smoke checks.

**Original sketch (historical; superseded by D-35):**

```
┌──────────────────────────────────────────────────────────────┐
│ ◇ Pandora    [ / Search… ]          Graph | Grid   + Add  ◯│  ← 48px top bar, --fg-10 bottom border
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


**Current processing aura (D-153):** reuse the empty canvas WorkspaceMesh, cropped to a 220px ellipse centred behind the bottom toolbar. Radial fade and 16px blur soften every edge; the same coral/pink/blue shader flows within it. Pending work alone controls visibility, with a 400ms entrance delay and fade/scale exit. Reduced motion/Background motion off retain the static mesh. This supersedes the historical SVG shoreline descriptions.

**Loose inspirations (D-154):** untagged/disconnected nodes sit on a nearby rim outside the tagged cluster rather than being pulled to its centre. Their colours and interactions are unchanged.


**Processing halo refinement (D-155):** the current mesh follows the toolbar outline with an even 18px inset, 94px height and 10px blur. It has no oval mask; it stays close to the controls. This supersedes the wider elliptical footprint of D-153.

**Current aura and Add interaction (D-163–D-165):** processing halo extends 32px around the toolbar with 24px blur, 122px height, 0.45 opacity, shader speed 1.2 and 3s drift. Add hover uses a pointer-following gradient cloud; activation disperses a 550ms ripple from that point (button centre for keyboard). Reduced motion skips dispersal and stops ambient mesh movement. These values supersede the earlier halo dimensions and border trace.
