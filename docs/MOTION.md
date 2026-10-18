# Pandora — Motion

Decision: D-46. User reference: [GSAPify animation collection](https://gsapify.com/gsap-animations/). This is a reference catalogue; the app uses the installed `gsap` package, not remote scripts or a GSAPify service.

## Implemented

**D-57–D-59 updates:** Add’s hover fill no longer changes gradient type or transitions all properties; only its border sweep animates. Other buttons have a quieter coral glow. Global keyboard focus uses a coral halo with a contrasting gap/core. Checked switches and selected toggles use coral.

**Mesh drift (D-58):** `workspace-mesh.tsx` uses GSAP matchMedia to move the static shader wrapper from scale 1.06/x −1%/y +.8% to scale 1.08/x +1%/y −.8%, over 16s with sine easing and yoyo repeat. The shader is not redrawn every frame. Only run with WebGL support and motion allowed. Settings → Background motion cancels/reverts the tween; live reduced-motion changes also revert it. The loop is deliberately subtle and can be paused. D-58 supersedes the stationary-workspace notes below.

`components/dock-panel.tsx` shares the entrance for Add, Search and Filters. Radix Popover anchors each panel 12px above the dock without a backdrop. GSAP animates opacity 0 → 1, y 8px → 0 and scale .98 → 1 over 180ms, `power2.out`, originating at the bottom. Closing is immediate so the next tool can open without waiting for an exit sequence. Radix owns placement; animate the content, not its positioning wrapper.

`gsap.matchMedia()` only creates the tween with `prefers-reduced-motion: no-preference`. Its cleanup reverts animations on unmount and preference changes. Reduced-motion users see the final state immediately. No additional React animation wrapper is needed for this small effect.

## Plan for later phases

D-51–D-53 adds a small CSS-only border trace **only for Add**: a coloured trail grows from 0° to 360° over 800ms **once**, covering the full perimeter and holding until pointer leave/focus loss. It does not loop. The next hover starts afresh. All other workspace/tool buttons use normal hover with a subtle coral glow, no tracing animation. Run the trace only on hover-capable devices with motion allowed. This small border paint does not move/scale the control. Reduced motion immediately shows Add’s full static accent; disabled buttons do not trace. Keep the cream focus outline. GSAP continues to own coordinated panel entrances. D-50’s mesh stays static to avoid background distraction and ongoing animation cost.

| Surface | Reference and intended motion | When to implement |
|---|---|---|
| Dock tools | Short upward reveal/fade; already implemented, 180ms | D-45 UI slice |
| Grid filtering | GSAPify “Flip Grid Filter”: short position transitions between the old/new layouts; animate only visible cards | Phase 4, when the filtered grid works |
| Item → details | “Shared Element Transition” / “Card Expand to Detail”: thumbnail continuity with a brief panel entrance, 180–240ms | Phase 3/4 detail view |
| Hover cards | Small lift/fade and the already specified ASCII shimmer; no hover-driven movement on touch | Phase 3/5 |
| Landing hero | Restrained staggered reveal for headline/ASCII artwork, up to 400ms; keep primary content readable before animation | Phase 5 |
| ASCII states | Brief success burst or glyph shimmer only where already required; plain readable error copy remains static | Phase 5 |
| Graph camera | The graph library owns fit/zoom and force simulation. Apply D-39’s fit-all/fit-matches behaviour through its camera API; instant camera movement with reduced motion | Phase 3 |

These are motion treatments for existing features, not additional product scope. Add GSAP plugins only for an implemented need. Do not prebuild a timeline manager, animate every node with GSAP, or hijack wheel scrolling with ScrollTrigger: wheel input belongs to graph zoom. Do not use simultaneous CSS and GSAP transforms on the same target. Cancel/revert tweens when switching tools; no autoplay background motion in the workspace.

## Checks

Check repeated opening, rapid tool switching, Escape/Close focus restoration, outside click, desktop/mobile panel bounds and live reduced-motion changes. Test the real behaviour in Playwright; do not rely only on animation durations. Further GSAP implementation should use the [official React guidance](https://gsap.com/resources/React/) and [matchMedia documentation](https://gsap.com/docs/v3/GSAP/gsap.matchMedia()/).

D-71: populated libraries do not mount or animate the mesh. The bottom capture glow fades over 180ms only when Add/Search is open; reduced motion changes it immediately.

D-72: the localized capture wash reuses WorkspaceMesh, including its motion preference and reduced-motion handling. Populated idle libraries still mount no shader; Add/Search mount only the cropped dock wash.

D-77: dock variant uses a 6-second sine drift with unequal fade peaks and 28% opacity. Empty state keeps its 16-second motion. Both obey Background motion and system reduced motion. The visual wash indicates tool activity, not a claim that a network request is running.

D-80: shader and crisp ASCII texture now share the same GSAP wrapper/drift. Blur applies only to `data-mesh-field`. Dock opacity is 55%/height 280px to make activity visible. No flashing or extra animation loop is added. The open-tool activity trigger remains unchanged.

D-81 supersedes D-80 texture motion: only `data-mesh-field` receives GSAP transforms. ASCII is fixed and reveals underlying light with a masked backdrop brightness effect; it never translates. Motion preferences still revert the field tween.

D-83 supersedes ASCII revisions: remove the texture layer entirely. Only the smooth blue/cyan dock field drifts, using the existing pause/reduced-motion handling. Empty mesh motion is unchanged.

D-85: dock uses Paper MeshGradient for liquid waves, speed .65 while pending work and zero when idle. A continuous linear fade replaces the two-lobe mask (no centre cutout). Empty state still uses StaticMeshGradient. Both shader speed and GSAP drift obey reduced motion/Background motion; the dock shader is capped at 400k pixels.

D-86: outer dock layer handles the shoreline reveal via 900ms opacity and 1400ms eased 80px vertical transition. Keep it mounted to interpolate on open/close; shader remains conditional. This outer CSS transform is separate from GSAP’s inner field transform. Reduced motion and Background motion off disable the reveal.

D-87: GSAP tweens must not recreate/revert on query or busy changes. Shader time persists across speed changes (.12 idle/.65 busy). Dock shoreline mask position eases 20% ↔ 80% over 8s; its lower fill stays continuous. Remove navy stop/drop shadow. Media cleanup still reverts all movement.

D-88/D-89 supersede dock shader/mask motion: inline SVG path morphs only peak Y coordinates over three 3s sine segments, fixed X positions. No lateral translation. Mounted SVG preserves phase across typing and retreat. Active CSS reveal waits 1s, then uses existing 900ms opacity/1400ms vertical rise; exit has no delay. Reduced motion/Background motion off remove all motion and delay. Empty Paper mesh unchanged.

D-91: three SVG paths with phase-offset starting shapes and 3.8/2.7/3.3s sine segments replace the single dock layer. Animate only path Y coordinates; vertical offsets 0/14/28 are static. Blur each path by 22px. Blue/pink/coral base and radial overlays use existing tokens. Existing GSAP matchMedia cleanup stops all three timelines; delay/exit unchanged.

D-92: entrance delay is now 400ms (was 1s); preserve rise/fade durations, zero exit delay and reduced-motion handling.

D-110: visibility follows data-loading, never panel-open state. Pending work can outlive a panel; completion/error starts the retreat. Keep existing 400ms entry delay and reduced-motion handling.

D-124: shared dock shell max-width interpolates 22rem/42rem over 320ms; incoming content uses a 220ms opacity/5px vertical reveal. No horizontal content translation. Existing reduced-motion override disables both.

D-128 supersedes the vertical part of D-124: remove translateY from composer reveal. Only max-width and opacity animate; dock and composer minimum height is 58px.
