export type AccountIdentity = { provider: "google" | "github" | "dribbble"; account: string };

/** The verified session's signup provider; a Dribbble username is never treated as email. */
export function accountIdentity(claims: { email?: unknown; app_metadata?: Record<string, unknown>; user_metadata?: Record<string, unknown> }): AccountIdentity | undefined {
  const raw = claims.app_metadata?.provider;
  const provider = raw === "custom:dribbble" ? "dribbble" : raw;
  if (provider !== "google" && provider !== "github" && provider !== "dribbble") return;
  const meta = claims.user_metadata ?? {};
  const email = typeof claims.email === "string" ? claims.email.trim() : "";
  const username = [meta.preferred_username, meta.user_name, meta.login].find((value): value is string => typeof value === "string" && !!value.trim());
  const name = [meta.full_name, meta.name].find((value): value is string => typeof value === "string" && !!value.trim());
  return { provider, account: (email || (username ? `@${username.replace(/^@/, "")}` : name || "Your account")).slice(0, 254) };
}
