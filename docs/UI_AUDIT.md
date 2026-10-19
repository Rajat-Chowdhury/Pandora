# UI consistency audit — 2026-10-19

Scope: rendered marketing, sign-in, workspace, Add/Search, Filters, Settings, graph/grid cards and shared UI primitives. Code inspection plus browser smoke checks; not a production load or security audit.

## Fixed

| Finding | Change |
|---|---|
| Home and Filters implemented the same choice control differently | One Radix-based `SegmentedControl`, using the home capsule styling, accessible labels and keyboard navigation |
| Four compact tag-chip renderers repeated the same layout | One `TagChip` for Add, composer suggestions, graph details and grid cards |
| An unreachable previous search panel duplicated the current composer | Deleted the old panel branch, its state, props and unused suggestion computation |
| Hidden processing mesh kept animating while idle | Mount while pending, retain through the exit fade, then unmount its WebGL canvas |
| Shared Button transitioned every property | Limit transitions to visual properties that actually change |
| Secondary Button hover referenced an undefined surface variable | Use the existing `--muted` surface token that defines the secondary colour |
| Composer corner values repeated across CSS and inline styles | Shared `--workspace-composer-radius` and `--workspace-tag-corner` tokens |
| Pastel control text relied on a surface colour token | Dedicated `--control-accent-foreground` semantic token |
| Appearance switching is deferred | Remove the controls and unused theme implementation/dependency; keep dark mode |

## Keep deliberately

- Full tag editing includes a colour picker; it is not the same interaction as a compact tag chip.
- Modal Dialog/Sheet and nonmodal dock Popover have different focus and outside-interaction behavior. Do not combine them just because both have borders.
- Existing Button, Input, Select, Switch and Slider primitives remain the shared controls. Sheet and InputGroup have live callers; they are not dead components.
- Use the existing Tailwind 4px spacing scale: 8px dense control gaps/insets, 12px compact card padding, 16px sections, 24px dialog padding. Half steps serve small icon/text alignment. Do not create a token for every utility value.
- Neutral surfaces, foreground hierarchy and destructive status colours come from globals. Content/tag colours come from `lib/tags.ts`; workspace shader colours come from `lib/workspace-palette.ts`. No component-local literal colour values were found in the TSX scan.
- Keep the current SearchComposer measurement observer. It reconnects when the draft changes; no measured bottleneck justifies extra mutable state or another hook.

## Remaining limits

- `npm audit` reports nine high advisories in the existing braces/micromatch/fast-glob chains used by ESLint/shadcn tooling. None list dnd-kit. npm proposes major downgrades of Next ESLint/shadcn; do not apply those blindly. Resolve upstream tooling separately.
- Provider order writes are owner-scoped but separate. Failures restore the previous order on a best-effort basis. An atomic RPC is warranted if concurrent priority editing becomes supported.
- No paid provider probes, real-key changes, production load measurements or physical touch-device checks were performed. Touch dragging uses the library's delayed TouchSensor; mouse dragging and the keyboard alternative are covered in browser tests.

Decisions: D-188/D-189. Validation results are recorded in `IMPLEMENTATION_PLAN.md`.
