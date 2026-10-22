// Onboarding interests (D-196). Each slug becomes an empty root tag; slugs match the synonym heads in lib/tags.ts.
export const MAX_INTERESTS = 5;
export const INTERESTS = [
  ["motion", "Motion"], ["typography", "Typography"], ["components", "Components"], ["color", "Colour"],
  ["layout", "Layout"], ["illustration", "Illustration"], ["icon", "Icons"], ["3d", "3D"],
  ["landing", "Landing pages"], ["dashboard", "Dashboards"], ["mobile", "Mobile apps"], ["branding", "Branding"],
] as const;

const SLUGS = new Set<string>(INTERESTS.map(([slug]) => slug));
/** Known slugs only, once each. */
export const cleanInterests = (input: unknown): string[] => (Array.isArray(input) ? [...new Set(input.filter((s): s is string => typeof s === "string" && SLUGS.has(s)))] : []);
