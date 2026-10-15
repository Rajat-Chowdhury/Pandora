# DesignKit — Motion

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
