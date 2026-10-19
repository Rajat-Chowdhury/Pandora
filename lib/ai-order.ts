/** Reordering may only permute the authenticated user's existing providers. */
export function validAiOrder(value: unknown, current: string[]): value is string[] {
  return Array.isArray(value) && value.length === current.length && value.length <= 5 &&
    new Set(value).size === value.length && value.every((provider) => typeof provider === "string" && current.includes(provider));
}
