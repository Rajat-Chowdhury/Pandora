import "server-only";
import { PostgrestClient } from "@supabase/postgrest-js";
import { importPKCS8, SignJWT } from "jose";
import { headers } from "next/headers";
import { connection } from "next/server";
import { readClaims, type ClaimsResult } from "./auth";
import type { Database } from "./database.types";

/** Queries run through Neon's Data API as one database role, so row level security decides what each person sees (D-438). */
export type AdminDb = PostgrestClient<Database>;
export type Db = AdminDb & { auth: { getClaims: () => Promise<ClaimsResult> } };
type Role = { role: "anon" | "service_role" } | { role: "authenticated"; sub: string };

let signingKey: ReturnType<typeof importPKCS8> | undefined;
async function token(role: Role) {
  signingKey ??= importPKCS8(Buffer.from(process.env.DATA_API_PRIVATE_KEY ?? "", "base64").toString(), "ES256");
  return new SignJWT(role).setProtectedHeader({ alg: "ES256", kid: process.env.DATA_API_KEY_ID })
    .setAudience("pandora").setIssuedAt().setExpirationTime("2m").sign(await signingKey);
}

/** Every request carries its own short-lived token. A failed session check fails the query; it never becomes an empty result. */
function connect(role: () => Role | Promise<Role>): AdminDb {
  return new PostgrestClient<Database>(process.env.DATA_API_URL ?? "", {
    fetch: async (input, init) => {
      const requestHeaders = new Headers(init?.headers);
      requestHeaders.set("Authorization", `Bearer ${await token(await role())}`);
      return fetch(input, { ...init, headers: requestHeaders, cache: "no-store" });
    },
  });
}

export const userDb = (sub: string) => connect(() => ({ role: "authenticated", sub }));

/** One person's access for shared code that asks who is signed in (lib/workspace-operation.ts). `sub` must come from a verified token. */
export const accountDb = (sub: string): Db =>
  Object.assign(userDb(sub), { auth: { getClaims: async (): Promise<ClaimsResult> => ({ data: { claims: { sub, app_metadata: {}, user_metadata: {} } }, error: null }) } });

/** Bypasses row level security: only for work a person may not do directly. Undefined when the server isn't configured. */
export const adminDb = (): AdminDb | undefined =>
  process.env.DATA_API_URL && process.env.DATA_API_PRIVATE_KEY ? connect(() => ({ role: "service_role" })) : undefined;

/** The signed-in person's database access, or anonymous access without a session. */
export async function createClient(): Promise<Db> {
  // Session checks compare expiry to Date.now(); keep them at request time, out of Partial Prefetching's prerender.
  await connection();
  const requestHeaders = await headers();
  let claims: Promise<ClaimsResult> | undefined;
  const getClaims = () => claims ??= readClaims(requestHeaders);
  const db = connect(async () => {
    const { data, error } = await getClaims();
    if (error) throw new DOMException(error.message, "AbortError"); // the one error postgrest-js does not retry
    return data ? { role: "authenticated", sub: data.claims.sub } : { role: "anon" };
  });
  return Object.assign(db, { auth: { getClaims } });
}
