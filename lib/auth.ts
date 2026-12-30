import "server-only";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { genericOAuth } from "better-auth/plugins";
import { PostgresDialect } from "kysely";
import { Pool } from "pg";
import { dribbbleProfile } from "./dribbble";

const DAY = 86_400;
const baseURL = process.env.BETTER_AUTH_URL;
/** Better Auth needs an email for everyone; Dribbble shares none, so its accounts get an address that can't exist. */
const NO_EMAIL = "@dribbble.invalid";

/** Accounts and sessions, shared with the connector's own instance (lib/mcp-auth.ts). */
export const authOptions = {
  baseURL,
  basePath: "/auth",
  secret: process.env.BETTER_AUTH_SECRET,
  telemetry: { enabled: false },
  database: {
    dialect: new PostgresDialect({ pool: new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 }) }),
    type: "postgres",
    schemaName: "auth",
  },
  advanced: { cookiePrefix: "pandora", database: { generateId: "uuid", validateSchema: false } }, // db/base.sql owns the tables; the startup check would query for signed-out visitors
  user: {
    modelName: "users",
    additionalFields: { provider: { type: "string", required: false }, username: { type: "string", required: false } },
  },
  // Sessions last like before the move (no timeout); the signed cookie answers for five minutes between database checks.
  session: { modelName: "sessions", expiresIn: 365 * DAY, updateAge: DAY, cookieCache: { enabled: true, maxAge: 300 } },
  account: { modelName: "accounts", updateAccountOnSignIn: false, storeStateStrategy: "cookie" },
  verification: { modelName: "verifications" },
} satisfies BetterAuthOptions;

/** Sign-in with Google, GitHub and Dribbble (D-438). Only /auth/callback is public; everything else is a server action. */
export const auth = betterAuth({
  ...authOptions,
  onAPIError: { errorURL: "/login" },
  // Pandora never calls these services again after sign-in, so their tokens are not kept.
  databaseHooks: { account: { create: { before: async (account) => ({ data: { ...account, accessToken: null, refreshToken: null, idToken: null } }) } } },
  socialProviders: {
    google: {
      clientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirectURI: `${baseURL}/auth/google`, // the address registered with Google (D-287)
      prompt: "select_account",
      mapProfileToUser: () => ({ provider: "google" }),
    },
    github: {
      clientId: process.env.GITHUB_CLIENT_ID ?? "",
      clientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
      mapProfileToUser: (profile) => ({ provider: "github", username: profile.login }),
    },
  },
  plugins: [
    genericOAuth({ config: [{
      providerId: "dribbble",
      clientId: process.env.DRIBBBLE_CLIENT_ID ?? "",
      clientSecret: process.env.DRIBBBLE_CLIENT_SECRET ?? "",
      authorizationUrl: "https://dribbble.com/oauth/authorize",
      tokenUrl: "https://dribbble.com/oauth/token",
      scopes: ["public"],
      getUserInfo: async ({ accessToken }) => {
        const profile = accessToken ? await dribbbleProfile(accessToken) : null;
        return profile && { ...profile, email: profile.id + NO_EMAIL, emailVerified: false };
      },
      mapProfileToUser: (profile) => ({ provider: "dribbble", username: profile.username as string | undefined }),
    }] }),
    nextCookies(), // must stay last
  ],
});

/** What the app reads about the signed-in person. */
export type Claims = { sub: string; email?: string; app_metadata: { provider?: string }; user_metadata: Record<string, unknown> };
export type ClaimsResult = { data: { claims: Claims } | null; error: Error | null };

/** The verified session, plus any refreshed cookies the caller should send back. */
export async function readClaims(requestHeaders: Headers): Promise<ClaimsResult & { cookies: string[] }> {
  try {
    const { headers, response } = await auth.api.getSession({ headers: requestHeaders, returnHeaders: true });
    const user = response?.user;
    return {
      data: user ? { claims: {
        sub: user.id,
        email: user.email.endsWith(NO_EMAIL) ? undefined : user.email,
        app_metadata: { provider: user.provider ?? undefined },
        user_metadata: { name: user.name || undefined, avatar_url: user.image ?? undefined, preferred_username: user.username ?? undefined },
      } } : null,
      error: null,
      cookies: headers.getSetCookie(),
    };
  } catch (error) {
    console.error("Session check unavailable", error instanceof Error ? error.name : "error");
    return { data: null, error: new Error("Session check unavailable"), cookies: [] };
  }
}
