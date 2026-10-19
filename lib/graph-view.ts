import { parseAsArrayOf, parseAsBoolean, parseAsFloat, parseAsString, parseAsStringLiteral, type inferParserType } from "nuqs";

/**
 * The Filters panel, kept in the URL (FR-20, D-109) so a view survives reloads and can be shared:
 * visibility toggles, Obsidian-style forces, colour groups (search queries) and the Favourites / Dead / Untagged views.
 */
export const graphView = {
  tags: parseAsBoolean.withDefault(true),
  orphans: parseAsBoolean.withDefault(true),
  manual: parseAsBoolean.withDefault(true),
  arrows: parseAsBoolean.withDefault(false),
  repel: parseAsFloat.withDefault(150),
  distance: parseAsFloat.withDefault(48),
  pull: parseAsFloat.withDefault(0.02),
  groups: parseAsArrayOf(parseAsString, "|").withDefault([]),
  show: parseAsStringLiteral(["all", "favorites", "dead", "untagged"] as const).withDefault("all"),
  /** Graph or card grid over the same filtered set (Phase 4, D-146). */
  layout: parseAsStringLiteral(["graph", "grid"] as const).withDefault("graph"),
};
export type GraphView = inferParserType<typeof graphView>;

export const FORCE_RANGES = {
  repel: { min: 20, max: 400, step: 10 },
  distance: { min: 15, max: 150, step: 1 },
  pull: { min: 0, max: 0.1, step: 0.005 },
} as const;
