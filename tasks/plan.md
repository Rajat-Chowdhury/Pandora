# Pandora landing redesign

Status: proposed direction for review; planning only. 2026-10-19.
Implementation checklist: [todo.md](todo.md). Existing landing stays unchanged until implementation is requested.

## Coherent creative direction: inspiration taking shape

This is the governing design direction, refined with `design-taste-frontend`. The reference notes below are evidence, not a menu of effects to combine. Where earlier exploratory suggestions differ, this section takes precedence.

**Design read:** a product landing for design-conscious people, using dark editorial space, soft coral atmosphere, precise ASCII artwork and a genuinely playable collection.

Taste settings: **DESIGN_VARIANCE 7 / MOTION_INTENSITY 7 / VISUAL_DENSITY 3**. Expressive composition and a memorable scroll sequence, with low information density and calm reading areas. Keep Pandora's existing shadcn/Radix foundation, Lucide icons, palette, logo and GSAP. Explicit user choices take priority over skill defaults: dark only, Inter as the starting typeface, gradients, glass and intentional dot/ASCII illustrations are all part of this brief.

### One visual metaphor

**Scattered inspiration becomes a useful constellation.** The same small collection of reference images appears throughout: first as fragments in the artwork, then as connected nodes in the demo, then as the result of a search. This continuity gives animation a purpose and makes the page recognizably Pandora.

The signature artwork is a **coral light field resolving into ASCII**. Imagine a soft, uneven ribbon of rose and pale coral across the lower edge of the hero. One edge breaks into crisp dots and characters; a few fragments resolve into reference thumbnails. Keep the text area dark and clear. The result should feel like a digital print with light behind it, rather than a full-screen fog or a generic particle background.

### Composition and colour rules

- A quiet dark page with a narrow brand header. Hero copy is left-aligned on desktop, with generous open space to the right; the coral/ASCII artwork spans the lower portion. Mobile keeps the reading order and crops the artwork deliberately.
- The hero is one strong two-line statement, a short support line and Log in / Share. No badges, announcement strips, decorative statistics or additional action row. The top of the product stage can enter the bottom of the first viewport on large screens; buttons must remain visible on small screens.
- Most of the composition stays neutral. Coral supplies the focal point, rose softens its edge, pale coral provides light. Existing blue may remain in actual content or a faint secondary transition, but does not become a competing ambient wash.
- Gradients have a defined shape: a ribbon/horizon in the hero, a narrow light source beneath the demo frame and a subdued echo under the footer. They do not repeat as identical blobs behind every section.
- Glass is a physical surface around controls, the live product and the footer: thin highlighted edge, restrained tint, shallow shadow. Copy and illustrations mostly sit directly on the dark canvas. Reuse existing radius tokens; pill actions, existing rounded panel frames, no new radius for each section.
- ASCII uses a consistent character/dot scale and follows image contours or the light ribbon. It is an illustration medium, not random terminal gibberish. Large art should be a small number of optimized layers, not thousands of animated DOM glyphs.

### Typography and proposed copy

Use **Inter display 600–650 + Inter body 400**, paired with **Geist Mono for small functional labels and ASCII**. This preserves the user's chosen font and creates contrast through role rather than mixing similar sans faces. Keep body tracking normal, body size 16–18px, and reading width around 45–55 characters. Start display tracking near -.04em with line-height 1.02–1.08; loosen at narrow sizes. The hero word keeps the same family and weight as its sentence.

Hero: **A home for your / next idea.**

Support: **Collect the sites, interactions and details you love. Find the right reference when your next brief lands.**

Only **idea** turns through coral-coloured page faces. The message remains readable and stable. Later copy is concrete: **Keep what caught your eye. → See the connections. → Find your starting point.**

### The four-part experience

| Part | Composition and working content | Motion and purpose |
|---|---|---|
| Hero | Quiet text above the coral/ASCII ribbon. Only Log in and Share; a few reference fragments at the edge of the artwork. | One restrained entry, followed by the masked word's page turns. The light field moves slightly on scroll to introduce depth. It settles while visitors read. |
| Playable product | One large front-facing glass frame containing the actual graph renderer and a local curated collection. Search examples such as “motion” and “pricing” help visitors begin; Enter/Send searches, node dragging and selection work, Reset restores the sample. | Artwork fragments visually lead into the frame. The frame settles before interaction; user input takes priority over choreography. Do not auto-change a query, selection or camera after the visitor starts exploring. |
| Reference journey | Three large compositions on one desktop horizontal track: a reference with its note, a connection diagram, a focused search result. Unequal visual layouts, shared alignment and a consistent collection; no three identical feature cards. Static captures are visibly artwork, with no fake editable controls. | One bounded scroll-driven horizontal passage tells Collect → Connect → Recall. Hairline connectors and thumbnail/ASCII layers resolve as each scene becomes active. Keep a legible hold on each scene rather than sweeping continuously past unreadable content. |
| Glass footer | Compact translucent panel with Pandora's mark, “Your next idea already has a starting point.” and the existing Log in / Share actions. | A quiet reveal and the final coral echo. End on a stable surface, not another animated spectacle. |

The horizontal journey is the recommended prototype, not an obligation to keep a poor interaction. If it feels slow or awkward, preserve the same scenes and transitions in vertical flow. No second pinned stack, endless marquee, custom cursor, magnetic button displacement, autoplay carousel or extra 3D scene.

### Motion score for the first prototype

These are starting values to tune in a browser, not measurements copied from the references.

| Moment | Starting behavior | Guardrail |
|---|---|---|
| Hero entrance | 500–650ms opacity/translate, at most 16px travel; actions follow by about 80ms. | Content is visible without JS; avoid letter-by-letter entrance. |
| Masked word | Brief readable hold, then two 700–900ms page-like turns through coral/rose/pale coral, then settle. Fixed mask with glyph clearance; duplicate faces decorative only. | No continuous automatic cycle. Exact hinge is decided in prototype review; the supplied still does not prove it. |
| Gradient/ASCII art | A pre-rendered soft light layer moves up to about 24px against a sharper ASCII layer as the hero leaves. A short opacity reveal connects fragments to thumbnails. | Animate transform/opacity, not blur radius or per-character state. No idle redraw loop for decorative art. |
| Demo reveal | Approximately 500ms opacity and up to 12px travel; flat and stationary before pointer or keyboard input. | No scroll-driven zoom/tilt while the demo is being used; wheel continues page scrolling until intentional demo interaction. Provide explicit fit/zoom controls if needed. |
| Horizontal journey | Pin only on wide, sufficiently tall desktop viewports. Scrub the track over its actual overflow distance with short narrative holds. Discrete previous/next controls move to the same chapter positions. | No global wheel interception; no mandatory snapping. Keyboard focus moves the corresponding chapter into view. Visible progress is functional chapter navigation, not decorative loading. |
| Buttons/footer | Reuse the Add/Send coral glow, with a quick 150–250ms hover/focus response. Footer reveal about 400ms. | Button hit areas stay still. No shader instance per CTA. |

At widths below the desktop breakpoint, on short viewports or with reduced motion, render the journey vertically in document order. No horizontal page overflow. With reduced motion, the headline, art and scene transitions use static final states; the product remains fully interactive. A loading poster reserves the demo's geometry; loading failure offers retry and accessible sample results. No-results search offers Clear/Reset. Share provides actual success/error feedback and treats cancellation quietly.

### Live product and performance contract

- One live graph, roughly 18–24 curated references, local state and the app's existing matching logic. No Supabase writes, API keys or paid AI calls in the landing demo. No new graph implementation.
- Reuse the same sample content in imagery, chapter compositions and the live graph. If a lower scene has a working control, connect it to this local demo model; otherwise present it clearly as an illustration. Avoid hidden canvases for inactive chapters.
- Lazy-load the live renderer near the viewport; keep title, actions and static art server-rendered. Reserve image/canvas dimensions and stop offscreen decorative work. GSAP owns scroll choreography; CSS handles simple states. No additional motion library.
- Use real product captures at appropriate 2x resolution in premium frames. Do not rasterize text needed for interaction or accessibility. Use existing public thumbnails and original generated/constructed art, not copied Mobbin assets.
- Inspect and reuse existing glow/glass/ASCII primitives before extracting anything. A small demo state owner and a motion leaf are justified; a universal animation system or one component per visual fragment is not.
- Measure LCP <2.5s, INP <200ms and CLS <0.1 targets on the finished implementation; report the actual environment and results. No performance claim based only on a passing build.

### Review sequence

1. One desktop and one mobile art-direction composition showing the type, coral/ASCII ribbon, demo frame and footer material. Review visual balance first.
2. A small hero-word and scroll-motion prototype. Review the page hinge, softness and pacing before extending the page.
3. One working hero-to-demo slice with real search, keyboard selection, drag and reset. Preserve this stable interaction while adding the lower journey.
4. Full page, then touch/reduced-motion/transparency, keyboard, contrast, loading/failure states and performance verification. Update the existing landing tests and design docs. Implementation begins only when requested; this turn records the plan.

## Intent

Make Pandora feel like a tool made by and for designers: expressive typography, a tangible collection of references, coral light, fine technical detail, and a product visitors can actually explore. The current source repeats static screenshots and conversion sections; its oversized muted copy competes with headings, and the dramatic background does more work than the product. Rebuild the hierarchy and interaction, rather than adding more decoration to that structure.

## Page story

1. **Hero: one idea, two actions.** Small Pandora mark, generous negative space, one strong headline, a short supporting sentence, **Log in** and **Share**. Remove the crowded navigation, eyebrow, repeated account CTAs and feature checklist. Account creation remains reachable through the existing login flow. Interpret “just a hero section text” as keeping the hero minimal; the requested demo, scrolling cards and footer follow below.
2. **Playable collection.** A large, front-facing glass browser frame with a curated working graph. Visitors type a query, submit it, drag nodes, inspect a reference and reset the demo. Sample queries make the first interaction obvious. This is the central product proof, not a screenshot pretending to be interactive.
3. **Three chapters: Collect → Connect → Recall.** A short editorial sequence of high-resolution product compositions and small playable interactions. A bounded horizontal desktop sequence is a candidate, subject to the motion prototype. Each chapter has one point and one short line of copy. On phones it becomes an ordinary vertical sequence.
4. **Glass footer.** A compact frosted panel with the mark, a designer-focused closing line, Log in and Share, plus only existing useful links. No invented social proof, pricing, integrations or legal destinations. No large repeated conversion section or long FAQ in this direction.

## Copy proposal

Recommended hero: **A home for your next idea.**

Supporting line: “Collect the sites, interactions and details you love. Find the right reference when your next brief lands.”

The word **idea** receives the masked colour/page treatment. Keep the word stable initially: the requested change is colour and page motion, not an unrelated rotating slogan.

Chapter copy:
- **Keep the detail that caught you.** Save a link with a note about what makes it work.
- **See what belongs together.** Explore the connections between your references.
- **Find it when the brief lands.** Search your collection for the detail you remember.

Alternative to compare in the first design review: **Good references. Better starting points.** Avoid claims about AI, team collaboration, or grid switching that the public demo cannot demonstrate accurately.

## Visual direction and all requested details

| Request | Planned treatment | Acceptance |
|---|---|---|
| 1. Masked hero word, book-like colour flips | Layer identical word faces inside a fixed mask. Coral, pale coral and rose derived from existing tokens; staggered page rotation with a hinge, not a slot-machine text swap. Prototype roughly 700–900ms turns with a quiet hold. Decorative layers hidden from assistive tech; one stable semantic heading. | No reflow or clipped glyphs; inspect against the user's missing screenshot before final motion. A short sequence settles; replay is optional. |
| 2. Interactive demos | Local seeded graph, real search, node drag/selection, preview and Reset. Any additional demo shown as a demo also has a working input or interaction. | Works without login; submitting never calls paid AI or writes data. Search uses the same matching behavior as the app. |
| 3. High-quality mockups | Sharp 2x captures of public sample content, deliberate crops in glass browser frames, contact shadows and hairline borders. Front-facing live content; perspective only on noninteractive supporting artwork. | Readable at final display size and mobile; no enlarged low-resolution captures or private data. |
| 4. Coral theme | Coral leads, rose supports, blue only as a restrained existing secondary colour. Derive all tint/alpha values from the shared palette. | No one-off component hex colours; contrast measured on final surfaces. |
| 5. Glass and blur | Reuse surface-glass/filter tokens and solid fallbacks; localized depth, not full-page blur. | Readable with reduced transparency and unsupported backdrop filters. |
| 6. Minimal hero/actions | Headline, short copy, Log in and Share only, with discreet brand identity. | No competing CTA set. Share means the public landing URL, not a user's collection. |
| 7. Keep ASCII | Fine ASCII textures, tiny indexing labels and thumbnail transitions, placed where they reinforce the collection metaphor. | Decoration never obscures text or fills the whole viewport with animation. |
| 8. Designers first | Concrete references: interactions, layouts, details and a brief arriving. | Copy explains what the visitor can do and avoids generic “unlock creativity” claims. |
| 9. Font balance | Recommended first study: Inter display 600 with Inter body 400, Geist Mono only for metadata/ASCII. Balance through size, weight and spacing instead of two very similar sans families. Compare one distinct display alternative in a specimen if this lacks character. | Hero roughly 56–96px responsive, leading 1–1.05, tracking about -.045em; body 16–18px, leading 1.5–1.6, normal tracking. Final values selected visually, not imposed globally on app headings. |
| 10. Coral button glow | Reuse existing Add/Send effect and shared Button. Primary Log in gets coral glow; Share quieter glass style. | Hover and keyboard focus equally clear; static reduced-motion state; no permanent expensive shader per button. |
| 11. Scroll/card animation | One restrained parallax layer, chapter card transitions, and optionally one pinned horizontal sequence using installed GSAP. No global wheel interception. | Normal page scroll outside the short sequence; no focus trap; vertical fallback on touch/reduced motion; sticky content never hides focused controls. |
| 12. Glass footer | Floating frosted panel over a restrained coral wash with generous bottom spacing. | Actual footer semantics, mobile wrapping, consistent tokens. |
| 13. Cloudflare reference | Treat as a priority reference to inspect for graphic/detail hierarchy once its Mobbin capture is accessible. | Do not invent visual findings from an inaccessible URL. |
| 14. Illustrations | Two or three purposeful hairline/dot-matrix motifs: stacked reference cards, a connection path and a search target. Reuse SVG/CSS/ASCII primitives. | Consistent stroke/dot scale; crisp at 1x/2x; decorative elements aria-hidden. |

## Screenshot review — 2026-10-19 refinement

Reviewed the six images supplied in chat. Images 5 and 6 show the same Zaro composition, so this is five distinct reference views. These observations supersede the earlier lack of visual evidence for Cloudflare. They are observations of still images, not verified animation behavior.

| Supplied reference | What is visible | How Pandora should use it |
|---|---|---|
| 1. Lovable headline crop | Heavy, compact sans text stays crisp on the left; the coloured ending blends blue/pink/orange and appears blurred or partially revealed. | Keep most of our headline crisp white. Confine the colour/mask effect to one word, using our coral/rose palette. A still cannot prove book-page rotation, direction or timing; retain the user's book-like motion request and review a prototype rather than claiming the screenshot demonstrates its mechanics. |
| 2. Cloudflare hero | An inset, rounded field of intense orange; large breathing room; centred headline and short support copy; a bright lower edge with a fine dot texture. | Use a controlled coral field or low coral horizon inside a dark hero, with a sparse dot-matrix fade. Give the headline room. Do not carry over the light theme, corporate navigation, announcement badge or their orange as a new brand colour. |
| 3. Cloudflare globe | A large dot-built object, thin connecting arcs, outlined circular markers, corner-bracket annotation boxes and an aligned lower strip separated by hairlines. | Illustrate a constellation of design references with fine connectors, dot/ASCII silhouettes and small bracketed labels. Use labels about actual actions such as Save, Tag and Find. Avoid a generic globe or unsupported performance statistics. |
| 4. Cloudflare comparison | A clearly divided two-panel story: scattered, overlapping fragments on one side; a concentrated colour field and one resolved state on the other. | Within the Collect → Connect → Recall sequence, show scattered reference fragments resolving into connected nodes. Label the transformation concretely: “Saved everywhere.” → “Ready for your next brief.” Keep it brief, and avoid adding another full section or invented claims. |
| 5–6. Zaro hero | Strong left-aligned headline, smaller calm body text, generous whitespace, a fine isometric stack of translucent planes and dots, a ruler/timeline and restrained monospace labels. | Borrow the precision and typography hierarchy. Use a few layered reference planes as supporting artwork, with coral points and meaningful category labels. Keep the interactive graph front-facing. Do not replace the minimal hero with a dense technical diagram or import their navigation/social-proof strip. |

### Refined art direction

**Dark editorial canvas, coral light, precise diagrams.** The references work through scale, spacing and structure as much as colour. Replace the old broad multicolour halo with a more deliberate coral horizon and sharper foreground elements. Keep glass localized to the demo frame, controls and footer. Hairlines, bracket corners, dots and restrained ASCII provide the texture; avoid making every section another rounded glass card.

- Hero remains text-led, with one accented word and two actions. The interactive collection follows it; the illustration must not compete with reading the headline.
- Typography study should prioritize a visibly stronger display weight and calmer, smaller body copy. Start with Inter 600–650 display / Inter 400 body and existing mono metadata; assess word shapes and spacing in the actual headline before adding another family. Do not infer the reference's exact font from screenshots.
- Let supporting illustrations have shallow layered depth. Use this to show collected references becoming a useful structure, rather than ornamental floating geometry.
- Prefer one continuous transformation through the three chapters over a catalogue of unrelated animation tricks. The optional horizontal treatment must serve that same story.
- Keep source art and captures distinct: reference images guide design and are not production artwork to embed. Product imagery must still use Pandora's own public sample content.

## Motion storyboard

- Entry: heading and actions reveal with a small opacity/position change; the hero word turns after it is legible. Avoid animating every letter.
- Demo arrival: frame reveals and settles into a flat, usable position before interaction. Never transform a canvas while the pointer is dragging it.
- Scroll chapters: three cards, one chapter at a time. Prototype a short pinned interval on desktop; use native vertical flow when the sequence does not improve comprehension. Provide visible previous/next controls if horizontal content is retained.
- Footer: a restrained reveal with coral light behind the glass.
- Reduced motion: static headline, no parallax, no pinned scrolling, immediate final card states. Pause decorative work while offscreen or the tab is hidden. No flashing colour cycle.

## Implementation boundaries

- Keep the landing shell server-rendered. Client islands only for the hero effect, Share, playable demo and scroll choreography.
- Inspect GraphCanvas, the current search helper and public seeded data before choosing the demo boundary. Reuse graph rendering and search; do not mount the whole authenticated Workspace with server actions on the marketing route. One small landing demo state owner is enough.
- Demo content is a modest curated local fixture, not a personal library. All demo edits reset locally. If capture is shown, use an explicitly labelled sample interaction rather than fetching arbitrary URLs.
- Use existing Share behavior from onboarding if it can be reused without importing onboarding. Native Web Share, copy-link fallback, visible success/error, cancellation quiet. Do not include private query parameters in shared URLs.
- Load the graph close to the viewport, reserve its full dimensions and show a sharp static poster until ready. Provide keyboard-searchable/selectable results alongside the canvas. Avoid several live canvases at once.
- Reuse Button, glass/glow tokens, existing ASCII helpers and installed GSAP. No new animation library or mockup dependency. Add a reusable component only when more than one real caller needs it.
- Scope new typography to landing until separately approved for the app. Auth and workspace behavior remain out of this redesign's scope.
- Update the existing landing tests: previous static-only/no-canvas assertions must change to delayed interactive loading. Keep real auth route assertions. Do not confuse passing functional checks with approval of the visual direction.

## Reference review and provenance

The following live pages were fetched for content and structure. This is not a claim that their animations have been visually inspected. Before implementation, inspect the selected examples in a browser and capture the exact cues to use.

- [Lovable](https://lovable.dev/): concise action-led hero and product-led storytelling. Primary direction for the user's requested colour mood; do not borrow its broad enterprise content.
- [Arc](https://arc.net/): benefit-led statements supported by product imagery. Use product framing as a study, not its current download messaging.
- [Dia](https://www.diabrowser.com/): reference for a focused product narrative; visual/motion review pending.
- [Notion desktop](https://www.notion.com/desktop): reference for readable product presentation and restrained hierarchy; visual review pending.
- [GSAPify examples](https://gsapify.com/gsap-animations/): motion exploration source only. Validate actual implementation against installed GSAP and its official docs.

These URLs initially failed through the research tool. The eight Mobbin previews were subsequently reviewed in the signed-in browser, as documented below. Rajat's site and full motion sequences remain unverified:

- [Arc Search](https://mobbin.com/apps/arc-search-ios-02538202-12e3-442b-a117-6a01fb89b809/ad29d12a-d51b-4904-b3d3-c0fa32c1b117/screens)
- [Wild](https://mobbin.com/sites/wild-d82dd132-b8da-4b36-9e04-2efb6d361095/9cd24b7e-5a2c-4276-b235-b53c8194f363/preview)
- [Save Design](https://mobbin.com/sites/save-design-1a158574-6387-4128-9ee6-35330df47f98/ba8dc8c0-fe81-4036-9ec3-de809c83c8fd/preview)
- [Space XAI](https://mobbin.com/sites/space-xai-10b58581-e299-4b48-909c-07bf30efffd1/cc6967c5-de20-45dd-b2e3-331d9e8f47d3/preview)
- [Aside](https://mobbin.com/sites/aside-b21f6e0b-d990-466d-a184-aa191cf15a72/f346ae41-4365-46a4-b27e-bbcac33cbe63/preview)
- [Luma](https://mobbin.com/sites/luma-49ca29ec-a679-4919-b50a-4c9fd058735e/660f87ee-b2b7-43cc-8c29-a70063ff2a6e/preview)
- [Rajat Chowdhury](https://rajatchowdhury.vercel.app/)
- [Opacity](https://mobbin.com/sites/opacity-ea9c78d7-0891-4efe-ae1e-d71fc65c2214/df98db31-3801-47e3-9a19-c9e25618ebc4/preview)
- [Cloudflare](https://mobbin.com/sites/cloudflare-393209cf-98e0-488a-8fdc-f2a1c4a8c3da/11d20028-f3e5-4085-855a-b472cf2bc6db/preview)

## Mobbin browser review — 2026-10-19

All eight supplied Mobbin URLs were opened in the user's signed-in in-app browser. The site previews rendered after loading, and Arc Search's first three screens plus onboarding thumbnails were visible. This supersedes the earlier research-tool access failure for these previews. Mobbin still displays an upgrade banner; full recordings/sections were not established as accessible. Findings below describe the visible preview frames, not verified scroll mechanics or animation timing.

| Reference | Observed preview | Application to Pandora |
|---|---|---|
| Cloudflare | Rounded orange hero, centred white headline, dot texture and bright lower horizon, consistent with supplied screenshots. | Main colour/composition cue: a coral horizon and precise diagram details on our dark canvas. |
| Wild | “CRAFT, ENGINEERED.” with asymmetric editorial text and a broad pixel-grid graphic in blue, yellow and red. | Primary ASCII/pixel art cue: one substantial structured graphic, not incidental noise everywhere. Translate colours to our palette. |
| Save.design | Dark page, compact left-aligned hero, vivid landscape-like artwork framing a dark product window. | Give product imagery a deliberate stage. Use original coral/ASCII artwork rather than copying its landscape. |
| SpaceXAI | Restrained centred two-line headline, short support text and two actions above a grid of product examples. | Clear text-to-product hierarchy; keep Pandora's two requested actions and avoid introducing an unnecessary feature grid. |
| Aside | A large front-facing browser window with a cyan/cloud-like surround and soft depth; product content remains the focus. | Best live-demo framing cue: flat usable UI, glass perimeter and a restrained coral atmosphere. |
| Luma | Event cards surround a large circular dark focal area with radiating streaks, central white headline and small actions. | Reference cards can orbit a visual centre in supporting artwork. Avoid its busy streak field behind Pandora's minimal hero. |
| Opacity | The observed preview frame is a near-empty light field with a compact centred two-line statement. | Borrow pacing and negative space; insufficient evidence to specify its full motion sequence. |
| Arc Search | Purple/blue/pink diffuse colour fields, white bold onboarding copy, a blur-softened text state and crisp states, rounded controls. | Localized blurred colour behind crisp typography and controls; retain Pandora's coral dominance and dark mode. Still frames do not establish transition timing. |

Priority synthesis: **Wild texture + Cloudflare structure/colour + Aside/Save.design product framing**, with Luma card composition and Arc softness used sparingly. Keep the existing minimal-hero proposal and interactive demo; this review refines visual execution rather than adding sections or features. Do not imply that every reference must contribute a separate effect.

## Review checkpoints

1. **Art direction first:** review desktop/mobile hero compositions, typography specimens, exact page-flip reference and a motion storyboard. Choose the direction before building the full page.
2. **Playable slice:** review hero plus functioning demo with real input and node interactions. Test on a narrow screen before extending the story.
3. **Full-page polish:** add chapters, illustrations and footer; review scroll timing, typography and mockup sharpness together.
4. **Release verification:** keyboard, reduced motion/transparency, touch/scroll, share fallbacks, no layout shift, lazy graph loading, lint/types/build and targeted plus regression tests. Measure against existing LCP <2.5s and accessibility >=95 targets; report measured results, not guarantees.

## Pending inputs and assumptions

- A Lovable headline still is now supplied and reviewed. It establishes the coloured/softened text treatment; exact page-turn hinge, direction and timing still require a motion reference or visual prototype review.
- The recommended font treatment and hero copy are proposals, not final approved design decisions.
- Minimal hero plus supporting demo/cards/footer is the current reading of the combined requirements.
- Horizontal scroll is explicitly exploratory (“maybe”); retain it only if the prototype improves the story without harming navigation.
- Share means “share Pandora's public link.” Public collection sharing remains out of scope.

## Risks

| Risk | Mitigation |
|---|---|
| Animation overwhelms product | One primary motion event per section; settle hero and pause offscreen work. |
| Live demo adds large startup cost | Lazy client island, small fixture, poster with reserved geometry, one canvas. |
| Mockup looks good but interaction is awkward | Flat live demo; perspective limited to static art. |
| Glass/ASCII hurts contrast | Sparse decoration, measured contrast, solid surface fallback. |
| Global font changes disturb the app | Landing-scoped typography until explicitly approved elsewhere. |
| References inaccessible | Clearly mark unreviewed examples; obtain the exact visual cue before claiming fidelity. |
