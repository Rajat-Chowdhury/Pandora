import "server-only";
import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { mcp, requireMcpAuth } from "@better-auth/mcp";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { jwt } from "better-auth/plugins";
import { authOptions } from "./auth";

/** What a connected app may do. No openid, profile or email scope: the app never learns who the person is. */
export const READ = "library:read";
export const WRITE = "library:write";

/** The address people paste into their AI app. Tokens are only good for exactly this address. */
export const connectorUrl = () => `${process.env.BETTER_AUTH_URL}/api/mcp`;

const create = () => betterAuth({
  ...(authOptions as BetterAuthOptions),
  onAPIError: { errorURL: "/connect/allow" },
  // Counted in the database, because each server instance would otherwise keep its own count.
  rateLimit: { enabled: true, storage: "database" },
  plugins: [
    jwt({ disabledPaths: ["/token"], disableSettingJwtHeader: true }),
    mcp({
      resource: connectorUrl(),
      loginPage: "/connect",
      consentPage: "/connect/allow",
      scopes: [READ, WRITE, "offline_access"],
      grantTypes: ["authorization_code", "refresh_token"],
      // Claude's servers renew tokens for many people from a few shared addresses, so the default 20 a minute is too low.
      rateLimit: { token: { window: 60, max: 120 } },
    }),
    // Apps identify themselves with a public https document. The transport refuses private addresses, redirects, slow or
    // large answers; open registration stays off.
    cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
    nextCookies(), // must stay last
  ],
});

let instance: ReturnType<typeof create> | undefined;
/**
 * The connector's OAuth server (D-441M). Separate from sign-in's `auth`, and only created on first use, so sign-in gains
 * no endpoints and visitors who never connect an app cause no queries. Only the routes under app/auth/oauth2,
 * app/auth/jwks and app/.well-known reach it.
 */
export const mcpAuth = () => instance ??= create();

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
type Consent = { id: string; clientId: string; scopes: string[]; createdAt: Date };

async function consentFor(userId: string, clientId: string) {
  const { adapter } = await mcpAuth().$context;
  return adapter.findOne<Consent>({ model: "oauthConsent", where: [{ field: "userId", value: userId }, { field: "clientId", value: clientId }] });
}

export type Grant = { userId: string; canWrite: boolean };

/**
 * Runs `work` for the one person a valid token names. The library checks signature, issuer, audience, expiry and scope;
 * then the person's permission is read again, so Disconnect works at once instead of when the token runs out.
 */
export const withGrant = (work: (request: Request, grant: Grant) => Promise<Response>) => {
  const guarded = requireMcpAuth(mcpAuth(), async (request, claims) => {
    const { sub, azp, iat } = claims;
    const consent = typeof sub === "string" && UUID.test(sub) && typeof azp === "string" && typeof iat === "number" ? await consentFor(sub, azp) : null;
    // A token from before the current permission belongs to one that was withdrawn.
    if (!consent || iat! * 1000 < new Date(consent.createdAt).getTime() || !consent.scopes.includes(READ)) {
      return Response.json({ error: "invalid_token" }, { status: 401, headers: {
        "WWW-Authenticate": `Bearer error="invalid_token", error_description="This connection was removed", resource_metadata="${process.env.BETTER_AUTH_URL}/.well-known/oauth-protected-resource/api/mcp"`,
      } });
    }
    const granted = String(claims.scope ?? "").split(" ");
    return work(request, { userId: sub!, canWrite: granted.includes(WRITE) && consent.scopes.includes(WRITE) });
  }, { resource: connectorUrl(), requiredScopes: [READ], challengeScopes: [READ, WRITE, "offline_access"] });
  return async (request: Request) => {
    try {
      return await guarded(request);
    } catch (error) {
      console.error("Connector unavailable", error instanceof Error ? error.name : "error");
      return Response.json({ error: "temporarily_unavailable" }, { status: 503 });
    }
  };
};

/** The name an app gave itself, trimmed for display. Anyone can choose any name, so always show `host` with it. */
export type AppLabel = { name: string; host: string };
export function appLabel(clientId: string, name?: string | null): AppLabel {
  const host = URL.canParse(clientId) ? new URL(clientId).host : clientId.slice(0, 80);
  return { name: name?.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 60) || host, host };
}

export async function clientLabel(clientId: string): Promise<AppLabel | null> {
  const { adapter } = await mcpAuth().$context;
  const client = await adapter.findOne<{ clientId: string; name?: string | null }>({ model: "oauthClient", where: [{ field: "clientId", value: clientId }] });
  return client && appLabel(client.clientId, client.name);
}

export type ConnectedApp = AppLabel & { clientId: string; canWrite: boolean; since: string };
export async function connectedApps(userId: string): Promise<ConnectedApp[]> {
  const { adapter } = await mcpAuth().$context;
  const consents = await adapter.findMany<Consent>({ model: "oauthConsent", where: [{ field: "userId", value: userId }], sortBy: { field: "createdAt", direction: "desc" }, limit: 100 });
  return Promise.all(consents.map(async ({ clientId, scopes, createdAt }) => ({
    ...(await clientLabel(clientId) ?? appLabel(clientId)), clientId, canWrite: scopes.includes(WRITE), since: new Date(createdAt).toISOString(),
  })));
}

/** Permission goes first: once it is gone every token of this app is refused, even if a later delete fails. */
export async function disconnectApp(userId: string, clientId: string) {
  const { adapter } = await mcpAuth().$context;
  for (const model of ["oauthConsent", "oauthRefreshToken", "oauthAccessToken"])
    await adapter.deleteMany({ model, where: [{ field: "userId", value: userId }, { field: "clientId", value: clientId }] });
}
