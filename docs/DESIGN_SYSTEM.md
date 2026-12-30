# Pandora — Design System

**Landing composition and gestures (D-286):** finite desktop sections centre their heading/content composition in the available viewport, with larger artwork and consistent gaps. How navigation reveals the panel edge below the header. Product tag artwork is enlarged over the shared mesh; Popular uses six static thumbnail cards and a few connections. Sweeps replay on hover, touch and keyboard, respecting reduced motion. Graph node gestures inspect first; external navigation requires a fresh press on the preview's Open action. Static walkthrough cards and caption space are reserved to keep mobile anchors stable.

**Reference actions and mobile (D-285):** resource-card buttons use the shared 8px radius token across graph popups, grids and landing demos. Other controls retain their existing shapes. Touch buttons and fields have 44px targets; mobile form text is at least 16px. Phone filters use two columns, dialogs and sheets scroll within the dynamic viewport, and a compact landing menu preserves section navigation. Footer navigation contains Privacy policy and Sitemap only.

**Current brand palette (D-430, supersedes D-429 and D-223):** the Waylume prism stops. Cool ramp ice `#80ebf3` → sky `#41bafe` → blue `#1279e6` → deep blue `#013bb3`; warm ramp lime `#eef18c` → gold `#fec44c` → orange `#ed8619` → rust `#be4501`; mint `#c0ffca` is the pastel for Add, Send and focus. **Every gradient uses one ramp, ordered light to dark**: never mix warm and cool, and never go light→dark→light. The only exception is rotating conic rings (`--workspace-aurora-stops`), which must loop back to their first stop. Shared CSS tokens and `lib/workspace-palette.ts` mirror these values. The brand mark (`public/brand.svg`) keeps its original colours by choice. They drive decorative aurora, mesh, hover and processing light; saved reference/tag colours remain independent.

**Latest typography (D-194, supersedes Rubik below):** headings and large landing copy use Inter from Google Fonts through next/font; weight 550, -0.06em tracking and white heading foreground. The desktop hero is 70px / 63px, scaling to 44px on mobile. Section/dialog sizes stay proportional; compact UI stays Geist. The unused Rubik font download is removed. Inter supersedes the AV Estiana trial at the user's request.

**Product landing and typography (D-191–D-193):** dark product marketing uses broad blue/pink/coral gradients and optimized images captured from Pandora's public demo. Rubik from Google Fonts is the heading and large-copy family, replacing Fraunces and superseding the prior Camera Plain/Geist/Brockmann heading trials. All headings and shared panel titles are bold (700), with -0.04em tracking; 48px headings use 53px line-height, with responsive marketing sizes and compact dialog sizes. Geist remains the compact UI family. Search chrome, modal dialogs, sheets, dock panels, menus and popovers share `--surface-glass` (76% card surface) and `--surface-glass-filter` (20px blur, 1.1 saturation), with solid card fallback when unsupported or reduced transparency is preferred.

**Landing page (D-199, supersedes the D-197 plan):** Lovable-style layout in dark mode: glass header and footer, coloured glows as shadows (layered box-shadows / blurred radials from workspace tokens), one light cream card for contrast, a gradient-filled closing headline, GSAP reveals that switch off with reduced motion. Styles live in `app/landing.css`. D-200 adds slide-over sections, the real graph demo with a mesh aura, a Duet-style footer horizon, and logo marks from simple-icons and LobeHub drawn as CSS masks.

**Current control contract (D-188/D-189; supersedes historical control notes below):** dark only, with Appearance switching deferred. Home and Filters use `components/ui/segmented-control.tsx`, including the home capsule's pastel selection. Compact tags use `components/tag-chip.tsx`; full colour editing remains in TagInput. Keep the existing 4px spacing scale, 8px dock insets/gaps, 12px compact-card padding, 16px section spacing and 24px dialog padding. Composer corners use `--workspace-composer-radius` (28px); selected tags use `--workspace-tag-corner` (20px) below. Add is a grey plus/text pill with blue/pink/coral aurora hover; Send is pastel. Search/Add/Send share the workspace glow palette. Processing mesh exists only while pending and through its exit fade. Settings is 576px on desktop, with title/Close in one row. See `UI_AUDIT.md` for intentional component differences and remaining limits.

**Auth screens (D-236):** a 350px form column, Pandora mark above the title, rounded email/password fields and submit followed by Google sign-in. Google uses its official dark outlined pill with a full-colour logo; the fallback uses the matching local SVG. The shared workspace mesh glows at the bottom and stays static for reduced motion. Styles are scoped in `app/login/auth.css`.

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

**Three layers (D-427).** Every colour lives in `app/colors.css`; nothing else holds a colour value. One token per role: no aliases.

| Layer | Where | Tokens | Points at |
|---|---|---|---|
| 1 · Primitives | `:root` at the top of `app/colors.css` | `--color-<hue>-<step>`: `neutral`, `slate`, `ice`, `sky`, `blue`, `mint`, `lime`, `gold`, `orange`, `rust`, `coral` ramps 50–950 (neutral and slate add 1000); the single `pink-400`; `--color-white`, `--color-black`; fixed alphas `--color-neutral-50-a6`, `--color-white-a8`, `--color-black-a30`…; third-party `--color-dribbble`, `--color-openai`, `--color-groq` | Raw values only |
| 2 · Semantic | `@theme inline static` in `app/colors.css`, plus three gradients in `:root` | Backgrounds `canvas`, `canvas-graph`, `surface`, `surface-raised`, `subtle`, `glass`, `inverse`; text `ink`, `ink-strong`, `ink-muted`, `mark`, `on-inverse`; lines `hairline`, `dim`; states `hover`, `pressed`, `focus`, `danger`, `favorite` (filled hearts); brand `brand-ice`, `brand-sky`, `brand-blue`, `brand-deep`, `brand-mint` (pastel), `brand-lime`, `brand-gold`, `brand-orange`, `brand-rust`; logos `logo-*`. Gradients `--brand-spectrum` (the full prism stop list, deep blue → rust), `--brand-gradient` (it at 90deg), `--brand-glow` (pointer cloud on ghost buttons), `--brand-glow-light` (it washed 50% white, for pastel pills), `--workspace-aurora-stops`, `--accent-gradient` (mint-50 → ice-50, near-white pastel) | One primitive each |
| 3 · Component | `:root` and `.landing` at the end of `app/colors.css` | Only real per-component knobs: `--button-primary-bg/-fg`, `--button-inset-shadow`, `--add-opener-bg/-fg`, `--dock-border`, `--dock-highlight`, `--toast-undo-bg/-fg`, `--slider-thumb`; landing `--line`, `--line-strong`, `--glass-edge`, `--landing-focus-ring`, `--nav-bg`, `--footer-title-resting-color` | Semantic tokens |

- **Ramps** share one OKLCH lightness per step: 50 .97, 100 .92, 200 .86, 300 .80, 400 .73, 500 .64, 600 .56, 700 .47, 800 .38, 900 .26, 950 .22, 1000 .18. Each colour the app used before D-427 sits unchanged on its nearest step; the other steps are generated around it. Off-lightness exceptions, kept exact: `coral-400` (destructive, L .70) and the prism anchors (`ice-200`, `sky-400`, `blue-600`, `blue-800`, `mint-100`, `lime-100`, `gold-200`, `orange-400`, `rust-600`). Each ramp's comment states its role.
- **Tailwind:** the default palette is cleared (`--color-*: initial`), so only semantic tokens are colour classes: `bg-canvas`, `bg-surface`, `bg-subtle`, `text-ink`, `text-ink-muted`, `border-hairline`, `text-danger`, `bg-dim/10`, `ring-ink/50`. Component tokens are used as `bg-(--button-primary-bg)`. The shadcn names (`background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`, `accent`, `destructive`, `border`, `input`, `ring`) and the old `--workspace-*`, `--control-*`, `--surface-glass` aliases were merged into these: `background`→`canvas`, `card`→`surface`, `popover`→`surface-raised`, `foreground`/`primary`/`ring`→`ink`, `muted`/`secondary`/`accent`→`subtle`, `muted-foreground`→`ink-muted`, `border`/`input`→`hairline`, `destructive`→`danger`, `heading`→`ink-strong`, `--workspace-<hue>`→`--color-brand-<hue>`, `--workspace-canvas`→`canvas-graph`, `--control-hover/-selected/-focus`→`hover`/`pressed`/`focus`, `--control-accent`→`--accent-gradient`, `--surface-glass`→`glass`. New shadcn components should be mapped onto these names when added.
- **Deliberate same-value pairs** (different roles, may diverge): `ink` / `inverse` (text vs light background), `surface` / `on-inverse` (background vs text on light), `ink-strong` / `--slider-thumb` / `--toast-undo-bg` (headings vs component fills), `canvas` / `--toast-undo-fg`.
- **Code that cannot read CSS** (WebGL meshes, canvas paint, the manifest, ASCII thumbnails, stored tag colours) imports `lib/color-tokens.ts`, which mirrors the needed primitives and gives them semantic names. `lib/color-tokens.test.ts` fails if the mirror drifts from `app/colors.css` or a literal appears outside layer 1. The graph canvas reads `--color-canvas-graph` and `--color-ink` with `getComputedStyle`. The root tag palette (§5) also lives there; its strings are stored in the database and must not change.
- **Reference:** `/tokens` renders 1 · Primitives, 2 · Semantic and 3 · Component straight from `app/colors.css`, with hex values and contrast on canvas read at runtime.
- **Allowed literals elsewhere:** `transparent`/`currentColor`, black/white in `mask-image` gradients (alpha only), canvas mask fills, the error screen's sampled-pixel reflection, and server-side image flattening.

**How to retheme:** edit primitives only. Change a ramp step's value (or point a semantic token at a different step) and every surface follows; update `lib/color-tokens.ts` if you change one of the primitives it mirrors (the unit test will tell you). Change one component without touching the rest through its layer-3 token, adding one only when that component needs its own knob.

Opacity steps are Tailwind modifiers (`text-ink/60`, `border-ink/40`), not extra tokens. `ink-muted` is cream at 66 %, already bumped for contrast. Historical names below: `--bg` → `canvas`, `--surface` → `surface`, `--surface-2` → `surface-raised`, `--fg` → `ink`, `--fg-10` → `hairline`, `--inset` → `--button-inset-shadow`.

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

**D-235 brand mark:** `public/brand.svg` is now a six-petal flower in the brand gradient (blue, light blue, pink, coral, orange, peach; screen-blended), shown in its own colours by `.brand-icon` (no mask, no tint). Its animation, `Breathe` (`components/ui/breathe.tsx`), is the loader: the petals fold to one circle and open again; reduced motion shows the open mark. App icons and `app/icon.svg` use the same mark. **Brand gradient:** `--brand-gradient` / `--workspace-aurora-stops`, taken from the landing footer: blue at the core, then light blue, pink, coral, orange and pale peach. ~~Current implementation, D-49–D-51:** the supplied mark is stored unchanged in `public/brand.svg` and tinted via `.brand-icon` CSS masking. Show only this icon at the graph’s top left, no label/badge. Landing/sign-in keep their text labels and use the same silhouette.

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

**Settings loading (D-187):** keep the heading and description visible while service cards load. Neon Drift is the theme-coloured 5×5 dot matrix with alternating diagonal brightness waves, adapted from Dot Matrix's DotmSquare1 timing. Use 24px in initial loading rows and 12–16px in Connecting chips/model/action rows. Reduced motion holds the alternating bright/dim pattern still. Remembered cards retain their layout while status refreshes; no initial claim of Active. The Background motion switch has visible explanatory text connected through aria-describedby.

**AI connection cards (D-183):** neutral bordered cards with provider/order at top left and a compact status chip at right. Model selection is always a dropdown; Test sits below, with reorder/remove icons aligned right. Add new lives in the section header and inserts a matching setup card in the ordered list. Labels remain visible on provider/key fields; model and icon controls have provider-specific accessible names.

**Glow palette and tag corners (D-181/D-182):** Search, Add and Send glow share blue/pink/coral; the masked borders share `--workspace-aurora-stops`. Selected chips below Add have equal left/bottom insets; lower parent corners become 20px while upper corners remain 28px.

**Current Add pill (D-179, supersedes D-178's fill):** neutral popover background and foreground text. Hover/focus-visible reveal a clipped 0.3-opacity blurred aurora wash and 0.65-opacity masked 1px edge, using existing workspace colour tokens. A 6s colour cycle runs only during interaction; reduced motion and Background motion off keep it static. No new dependency.

**Add opener (D-178):** the Search dock's Add action is a 40px-high pastel pill with a plus icon, visible Add label and 14px horizontal padding. Uses the existing control-accent token and overrides D-173's plain icon treatment.

**D-175 glow refinement:** current mesh spill opacity is 0.12 (increased from 0.06 to restore a small visible surrounding glow). Border opacity, motion, 8px extension and 12px blur are unchanged.

**Current processing border (D-175, supersedes the halo dimensions below):** a 2px masked conic gradient uses existing coral/pink/blue tokens, 0.55 opacity and 0.6px softness. Colour cycles around the actual Search/Add composer perimeter every 6s; it inherits the radius and does not intercept pointer input. Pending-only visibility retains a 400ms entrance delay and 600ms fade. The mesh spill is reduced to 8px extension, 12px blur and 0.06 opacity; Search spill height follows the measured dock plus 16px. Reduced motion and Background motion off keep the edge static.

**Add submit interaction (D-174):** the Add composer's pastel arrow button shares Search Send's clipped pointer cloud and activation ripple, including keyboard centre origin and reduced-motion suppression. The Add-new opener remains a plain icon.

Before any UI PR merges:

1. Web Interface Guidelines checklist (skill) passes.
2. Taste skill review: no generic AI look (no purple gradients, no emoji icons, no centred-everything).
3. Keyboard-only walkthrough of the changed flow.
4. Reduced-motion check.


**Current processing aura (D-153):** reuse the empty canvas WorkspaceMesh, cropped to a 220px ellipse centred behind the bottom toolbar. Radial fade and 16px blur soften every edge; the same coral/pink/blue shader flows within it. Pending work alone controls visibility, with a 400ms entrance delay and fade/scale exit. Reduced motion/Background motion off retain the static mesh. This supersedes the historical SVG shoreline descriptions.

**Loose inspirations (D-154):** untagged/disconnected nodes sit on a nearby rim outside the tagged cluster rather than being pulled to its centre. Their colours and interactions are unchanged.


**Processing halo refinement (D-155):** the current mesh follows the toolbar outline with an even 18px inset, 94px height and 10px blur. It has no oval mask; it stays close to the controls. This supersedes the wider elliptical footprint of D-153.

**Current aura and Add interaction (D-163–D-165):** processing halo extends 32px around the toolbar with 24px blur, 122px desktop / 166px mobile height, 0.225 opacity, shader speed 1.2 and 3s drift. Add hover uses a pointer-following gradient cloud; activation disperses a 550ms ripple from that point (button centre for keyboard). Reduced motion skips dispersal and stops ambient mesh movement. These values supersede the earlier halo dimensions and border trace.

**Search composer (D-173, supersedes the Add styling above):** transparent textarea without an inset grey fill or search icon; plain Add icon, with the pastel background and pointer cloud/dispersal moved to Send. Send appears for nonblank drafts; Filters and Fit remain visible in every state. Compact fields use the existing capsule (28px mobile radius); multiline fields use 28px corners, text above the action row and an expand/collapse icon at top right. Keep 8px control gaps/inset. Aura height follows the measured search dock plus 64px; typing alone never activates it. Enter submits, Shift+Enter inserts a line, and Escape collapses an expanded field before clearing a draft.

**Card hover light (D-243–D-245):** content cards use `card-glow` on a positioned container. Root-level CardGlow delegates pointer tracking, including portals; its shared CSS supplies a soft blue/pink/orange wash and masked brand border. How it works applies this to its outer panel. Focus within is visible and reduced motion removes the fade.

**Live landing walkthrough (D-248):** the landing scenes render AddComposer, SearchComposer, ReferenceCard, TagViewTabs, FiltersPanel, FavoriteToggle and DockAura from the same sources as the workspace. Keep visual changes in those shared components; demo controllers own only local data/actions and framing. Product-card groups share pointer lighting. Graph previews fit around visible overlays and use an internal scroll area if space is limited (D-250).

**Utility controls and profile (D-295–D-299):** normal action/icon buttons use the shared 8px radius. Ghost controls, including like and close, have transparent borders/backgrounds at rest and subtle hover fill; selected hearts keep their icon state without a persistent button fill. Preserve explicit Add/Send, brand CTA and selection-chip shapes. Dialog/sheet close controls share the title row. Profile and onboarding reuse the name, local avatar and interest controls; settings leads with the branded remaining-use card and starts Advanced collapsed. Keep the usage-card geometry while checking, and show unavailable rather than inventing a quota when it cannot be read. The profile menu reuses the selected avatar and brand usage gradient. Advanced uses a rotating chevron, and test feedback belongs beside its provider's Test action. Form validation uses the shared glass toast while retaining native submission blocking, field focus and server validation. Auth errors also use an inline description, coloured label and a rounded input halo. The profile identity row has a complete rounded border and glass fill.

**AI usage explanations (D-300/D-301):** reuse `AiUsageInfo` for the landing section, profile allowance dialog and empty Your tags capture screen. Three dark cards have 24px corners, larger palette-coloured icons, prominent use counts and short captions. Use three columns on wider screens and stack on phones. The `data-card-glow-group` attribute joins them to the existing delegated pointer light and grouped hover styling. Free-from-allowance actions form a compact icon row; full action descriptions, retries, failures and own-key fallback live in native disclosure details. The empty collection scrolls within its viewport and reserves header space when focusing capture. Opening a landing disclosure refreshes Stories' scroll geometry. Do not show account history or provider-specific guesses in shared instructional copy.

**Feature bento (D-302):** retain the original nine tiles, explanatory copy, browser logos, full live feature graph and responsive grid. Import, share and export have separate tiles. The compact AI usage cards and their grouped glow remain independent of this restored feature layout.

**Illustrated landing usage (D-303):** the landing variant of AiUsageInfo uses inert real product components in masked artwork above bottom captions. Keep counting, retry/failure and own-key fallback rules visible without a disclosure. Unlimited actions are noninteractive chips. Compact popup and empty-state variants retain their disclosure. Feature utility titles use matching typography, bottom alignment and one-line subtext; icons share 24px dimensions.

**Usage preview refinements (D-304):** enlarged inputs crop at the artwork edge; the tagging crop highlights a different sample's tags. Mesh colour belongs to a local blurred component aura, with opaque component surfaces and the existing grouped border light. Keep more space between cards and unlimited chips, omit landing fine print, and centre the Stories heading.

**Usage preview completion (D-305):** product and usage artwork share a 360–400px responsive height. Usage reference artwork fits its whole centred card, including image, tags and Open action. Non-graph previews share a component-local blurred aura. Sample Add/search composers activate the existing data-loading AI outline; unlimited chips reuse glow-ring hover styling with reduced-motion support. The provider chip reads Your own AI service.

**Usage copy and crop (D-306):** keep the QClay reference, with a centred 320px maximum width and 40px top crop to prioritise tags. Illustrated cards have one regular body paragraph each, including counts and relevant retry/failure rules; omit separate tiny count/note lines.

**Onboarding (D-307):** selected portrait is 144px on phones and 160px on wider screens. Name follows the portrait; 56px avatar options form one scrollable row with visible selection/focus rings. Interests follow the choices. Hide the AI introduction panel. The profile editor retains its grid through the shared field component's default presentation.

**Portrait and completion refinement (D-354, supersedes the footer placement in D-349/D-352):** the selected large Gaze portrait follows a nearby mouse with bounded eye movement and returns to its built-in motion outside that area. Reduced motion disables tracking; selectors stay static. On desktop, the completion action follows the interest chips when they fit. On shorter desktops the body shrinks and scrolls above the visible action; phones retain the pinned footer.

**Scrollbars (D-355):** shared visible scrollbars use a rounded neutral thumb with transparent track/corner and hidden arrow buttons. Chromium/WebKit use a 10px gutter with a 6px thumb; other browsers use native thin styling. Existing hidden scrollbar exceptions remain. Forced-colour mode retains system controls.

**Popular cards (D-356):** the shared app/landing card omits the kebab for Popular, retains the heart and Add to mine, and gives Open the full action-row width. Tags have the same 16px clearance to the first action as saved cards; Add to mine and Open remain 8px apart in both inline and floating presentations.

**Tag suggestions and landing illustrations (D-357/D-358):** tag-entry/composer options reuse TagChip and tagColor, retaining full clickable rows and keyboard selection. New-tag rows pair Add with the same chip. Landing product artwork is 320–360px tall, the save composer is vertically centred with its original 480px width, .95 scale and 28px left offset (D-359), and the bottom-anchored tag illustration crops its top while keeping tags/actions visible.

**Onboarding avatar wrapping (D-350, supersedes D-307/D-308):** sixteen animated Gaze/Pastel Wall choices form a full-width four-column grid, increasing to eight columns at 560px. Portraits are 128px on phones and 160px on wider screens. A dark overlay/check marks selection; native radios retain keyboard and visible focus support. The verified OAuth provider/account chip sits above the portrait in onboarding and Profile. Gaze is the only supported style; existing voxel values migrate deterministically. Reduced motion disables built-in SVG animation.

**Onboarding viewport (D-349):** a fixed Back/brand header and completion footer surround the shared faded PopupBody. Only content scrolls, including on short screens; safe-area insets protect the fixed actions. Back returns to the auth page remembered when OAuth started.

**Mobile reference cards and landing (D-351):** shared card actions remain 32px on touch and desktop; editable tag targets are 24px with tight, baseline-free flex rows. Other touch controls retain their 44px targets. Phone landing sections use 96px spacing, a single-column feature grid and six references in the decorative connection graph. Phone tag illustrations anchor 24px above the frame bottom to expose their actions.

**Control/error refinement (D-309):** --input reuses --border for quiet resting outlines across inputs, textareas, selects and outlined controls. Keep visible focus, selected states and red invalid outlines. Shared interest preferences show Choose up to 5 and a live count, disable only unselected choices at five and enforce the limit server-side. Invalid email-code fields retain 12px corners with a red border/halo, red label/status and a glass error toast; clear invalid state on edits.

**Bottom-toolbar exception (D-310):** shared SearchComposer and AddComposer buttons use rounded-full with round corner geometry. This applies to all child buttons and interaction states; other small utility controls retain 8px corners.

**Onboarding background (D-311):** reuse AuthGlow's existing empty-workspace mesh inside an isolated full-width page layer. Keep its lower-page fade and pointer-events:none; the shared shader freezes under reduced motion.

**Onboarding completion (D-313):** while profile setup or navigation is pending, show the existing centred WorkspaceLoader over the ambient mesh instead of the form/button. Save failures restore the filled form and error feedback.

**Empty-workspace usage cards (D-314):** AiUsageInfo's compact presentation uses 20px top-left icons, 16px padding, left-aligned titles and 14px body text with the use count inline. No preview imagery or oversized count. Three columns on wider screens, stacked on phones; unlimited actions use existing glow-ring chips and full rules remain collapsed.

**Usage and export polish (D-315/D-316):** compact cards/chips reuse the surface-glass fill and blur tokens with reduced-transparency/unsupported-blur fallback. Compact icons are neutral, adding uses Plus, and the AI allowance heading is one sentence. The profile quota uses a distinct separator with no bottom border or redundant link text. Export options are left-aligned icon rows with format-specific recommendations and a separate exclusions note.

**Usage popup and disclosures (D-317/D-318):** the popup and landing reuse the same illustrated card layout and shared landing-product-art.css; the popup expands to 1024px when space permits and scrolls internally. Empty-state usage remains compact and omits the additional-details disclosure.

**Popup More info (D-319):** a native details/summary disclosure is collapsed initially, keyboard operable and limited to the usage dialog. Explain current answered-call metering, included automatic repairs, own-service fallback and daily resets. Keep extra disclosure off the empty workspace.

**Usage popup scrolling (D-320):** the dialog is a capped flex column with a nonshrinking header. Its labelled content region owns scrolling, keyboard focus and scroll padding. A 20px gradient mask softens both content edges; the title/Close are never masked or scrolled.

**System popup scrolling (D-321):** use PopupBody between a nonshrinking header and any persistent action row. The outer popup never scrolls; only its softly masked body does. Keep submit buttons inside their form but outside its scrolling child. Dialogs, sheets, dock panels, menus and floating reference previews share this treatment. The AI usage popup includes a live remaining-use meter with honest loading/unavailable states.

**AI usage loading and Profile actions (D-326):** recent account-scoped status metadata can render immediately while it refreshes; first reads use a neutral skeleton with no guessed meter value. Profile footer actions are ordinary right-aligned utility buttons; onboarding retains its full-width brand action. Topic guidance includes the collection-preservation reassurance.

**Resource cards (D-327):** ReferenceCard is shared across graph, grid, marketing and demos. Image/heart, title/ghost kebab, tags/editor, then full-width Open. Editable cards expose menu actions and tag shortcuts; read-only cards retain the structure without unsupported account operations. Resource cards use a plain neutral surface/border, without card-glow. The tag field uses a keyboard underline instead of nested rectangular outlines.

**Resource-card refinements (D-328):** Heart beside title; ghost kebab beside Open. Editing replaces the Open row with Retag with AI above Cancel/Save tags. Empty tags expose manual and AI actions. Rounded neutral tag entry has no focus underline; keyboard focus changes its fill. Cards expand naturally, with hidden scrollbar chrome only when viewport containment requires overflow. Add to mine and Open have an 8px gap.

**AI choice and warnings (D-329):** native keyboard-operable radios choose a single service. Errors do not change selection. Bottom warning toasts link to Settings; Pandora warns at 20% remaining and at zero. Manual saves explain both retagging paths.

**Card spacing (D-330):** Open and kebab are 32px high; tags/actions have 16px separation on editable tagged cards. Community Add to mine/Open retains the compact 8px gap. The heart aligns with the first title line.

**Popup/editor polish (D-331):** popup side and bottom insets are 24px. More info has no divider and reveals its content by scrolling only the popup body. Connected ideas uses the 24px Network utility icon. Card retagging is full-width outline; Cancel/Save share two equal columns.

**Tag entry (D-332):** chips occupy their own wrapping row block; the rounded input always fills the row beneath. Suggestions use the existing anchored Command popup and commit immediately on click or keyboard selection.

**Multi-tag selection (D-333):** keep suggestions open after each addition; dismiss on outside interaction or Escape. Chips and input share one select area.

**Preview consistency and usage spacing (D-334/D-335):** landing product/usage card illustrations show the same heart/title and Open/kebab rows as saved cards. Popular walkthrough interactions are local. Usage popup art is 320px high with a 16px bottom fade and 16px copy-top padding; landing art keeps its existing dimensions.

**Provider identity and dropdown details (D-336):** Gemini/Claude retain SVG brand colors; OpenAI green/Groq coral use AI_PROVIDER_COLORS in lib/workspace-palette.ts, OpenRouter uses workspace blue. The chosen service alone has the blue card border. Personal selection opens Advanced; Pandora does not contain the other provider notice. Dropdown scroll rows are 32px high inside 8px padding with edge radii reduced by that inset and the shared corner shape.

**Approved ASCII loading (D-340):** resource previews use the thirteen supplied character grids and approved per-artwork crops, selected deterministically by item ID. Render text immediately using the local monospace stack, with 1.2 line height and softly masked source edges inside the card’s rounded image frame. New captures carry their sampled background/foreground colours in the immutable stored filename; blue background/white image text becomes blue background/white ASCII, and white/purple behaves likewise. The original image replaces the placeholder only after decoding. Graph nodes bake these same characters locally once; no bitmap placeholder or web-font download.

## Auth and Profile refinements (D-341–D-343)

Google appears above credentials at 768px and wider, below them on phones. Password visibility buttons have equal pill insets and a minimum 44px phone target. Brand gradients respond at the actual touch/pen position; Add and Google rings light on press and clear after release, with static reduced-motion feedback. Profile omits email and uses 40px between its four field sections; its header and utility actions remain pinned.

**OAuth-only public screens (D-345):** the public sign-in/signup stack now shows Google and GitHub with the same 48px pill, provider icon, keyboard focus and press glow. Email fields, separators and recovery links are absent. The earlier responsive email ordering remains only in the development preview for the paused flow. Dribbble stays hidden until its paused provider setup is complete.

**Avatar and card refinement (D-352/D-353):** the mobile selector is a single 52px horizontal native scroller; desktop retains eight columns. Thumbnail SVGs request `?static=1`, while the main portrait keeps reduced-motion-aware animation. The left Pandora home mark replaces Back; omit the privacy caption. Use `--brand-dribbble` for Dribbble masks in auth/account chips. Card touch/pen presses use the same pointer-position glow as hover, expire after release/cancel, and preserve scrolling/link actions. Keyboard glow uses focus-visible descendants. Feature graph art is enlarged 12%; cropped-top tag illustrations keep the action row clear. Shared ReferenceCard owns the 8px content gaps, saved-card controls and Popular heart/kebab variant. Popular hearts save/reuse the private item and change its personal favourite flag, including undoing the favourite; landing demonstrations use local-only callbacks.

**AI usage illustrations (D-360):** Adding links and AI search inputs are vertically centred in their artwork areas, with the existing 460px width, 1.08 scale and 30px left inset retained.

**Tag dropdown scrolling/dismissal (D-361):** show all matching unselected choices in the existing 192px scroll area. The first outside canvas press closes only the tag dropdown, preserving the preview and draft; subsequent presses retain normal graph selection/dismissal.

**Reference-height product cards (D-362):** desktop product cards use a 530px minimum height with 400px artwork and bottom-aligned copy. Keep the original save framing and vertically centred input; the tag preview starts 40px above the artwork to retain its cropped top. Stacked phone geometry is retained.

**Preview controls (D-363, supersedes D-328 placement):** the shared card heart overlays the thumbnail at top-right with a translucent neutral backing. The kebab occupies the former heart position beside the title; Popular has no kebab. Open fills the footer row. Editing retains its existing controls and dismissal behaviour.

**Ghost thumbnail heart (D-364):** remove the backing panel behind the thumbnail heart. Its inactive stroke uses the white heading token; an icon-only drop shadow uses the dark background token to keep the outline visible on light imagery. Preserve ghost hover/focus and pink active state.

**Composer tag focus/prompt (D-365):** the Add tags input has no individual focus outline; the composer focus-within border remains the focus indicator. Prompt: Start typing #tag or #tag/nested to add tags. Shared by live composers and landing demos.

**Explicit tag selection (D-366):** entering tag edit mode focuses the Select tags field without opening its list. Field/arrow clicks toggle suggestions; typing, ArrowDown or Enter on an empty closed field opens it. Retag with AI remains visible before selection. Shared by app and landing editors.

**Notification consistency (D-388):** toast and persistent status surfaces use --notification-radius (12px), 8px/12px padding, 8px gaps, 12px text and 16px Lucide outline icons. Neutral messages remain icon-free; semantic symbols remain distinct. Actions share neutral outlined 28px controls with --radius (8px) corners and visible keyboard focus. Undo bars occupy the content pseudo-element at the bottom inside the curved corners, leaving Sonner's hover bridge untouched. Existing expiry and reduced-motion behavior remain.

**Footer and timed action emphasis (D-389):** footer socials reuse brand-outline in 44px circles with centered 20px filled LinkedIn/heart glyphs. Countdown toast action buttons use --heading-foreground white fill and --background dark text; neutral untimed actions remain outlined.

**Toast placement (D-390):** bottom toast offset follows the dock shell height plus its existing safe-area padding and a 12px gap. Recalculate for composer expansion, wrapping and notices; reset on leaving the workspace. Footer social links expose LinkedIn/Portfolio native hover titles.

**OAuth feedback (D-391):** auth-error-toast shares notification geometry and glass surface, with --destructive border, icon and text. Preserve the exact retry message; remove the inline auth-alert.

**Hints and toast density (D-392/D-393):** reuse TooltipHint/TooltipContent for native-title replacements, including footer icons. Use content-sized centered toasts within the viewport width cap, semantic icons for status and RotateCcw/Trash2 for restore/delete. **Phone avatars (D-394):** Profile-only gutter bleed excludes onboarding; cap the onboarding phone picker at 376px. Desktop picker styles are unchanged.

**Quiet controls (D-395/D-396):** no hover tooltip on Add/Search toolbar actions or favourite hearts. Preserve accessible labels, selected/pressed state and AI active/inactive help.

**Onboarding avatar overflow (D-399):** phone onboarding uses -16px strip margins with 16px horizontal/scroll padding. Profile uses its own -24px/24px rule. Keep swipe and outer-viewport clipping; avoid clipping at the form inset. Desktop styles remain unchanged.

**Final phone corrections (D-400/D-401):** onboarding strips span the phone viewport while individual columns cap at 64px. Center Sonner's viewport-safe container at 50% before centering each content-sized toast; do not retain the library's full-width mobile container with an extra 16px left offset. Fit is the sole toolbar action tooltip, delayed 1000ms; ghost/favourite actions have none.

**Unified stack (D-402):** use one bottom-center Sonner toaster with up to five visible entries and 8px gaps. OfflineSync's persistent status updates in place under offline-sync rather than rendering a top banner. Preserve hover/expiry behavior.

**Countdown colour (D-403):** use --brand-gradient on the shared Undo countdown instead of a solid blue. Existing timing and motion behavior remain unchanged.

**Delayed toolbar hints (D-407):** AI online status reads AI is online. Use the same cream TooltipContent and 1000ms delay for Tag, Stop, Filters, Fit view, Close and backwards result/review navigation. Button accepts an explicit tooltipDelay for these ghost-control exceptions, consumes title without rendering a native title, and provider skip-delay is zero so every new hover waits. Preserve quiet favourites, provider removal and Add controls, plus keyboard labels and reduced-motion styling.

**Phone feature composition (D-409):** at 600px and below, use two columns and 12px gaps. The graph, nested-tags, search and shorter Export cards span both columns. Pair No twin tags with AI and Connected ideas with Share. Compact cards use 18px padding, natural text wrapping and varied minimum heights; keep desktop/tablet rules unchanged.

**Workspace suggestions (D-410):** use the reviewed 360px glass card, 16px corners, 20px padding, 32px brand mark, 18px title and 13px body. Neutral outlined Maybe later/Not now and pastel primary pill actions are 38px tall. Position 12px above the dock; no timers or automatic timeout. Respect reduced transparency/motion and keep focus in the canvas until the user chooses a card action. Install instructions use the existing accessible dialog. Find me on labels the existing footer social group (D-411).

Toast stacks automatically expand while a countdown/Undo action is present (D-414). Ordinary notifications remain collapsed until hovered; presentation expansion alone must not pause countdowns.
