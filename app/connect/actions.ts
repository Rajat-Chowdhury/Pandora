"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/db";
import { connectedApps, connectorUrl, disconnectApp, mcpAuth, type ConnectedApp } from "@/lib/mcp-auth";

/** Allow or Cancel on /connect/allow. Better Auth checks the signed request and the session again. */
export async function answerConnection(form: FormData) {
  const query = form.get("query"), answer = form.get("answer");
  let next = "/connect/allow?error=invalid_request";
  if (typeof query === "string" && query.length < 8000 && (answer === "allow" || answer === "cancel")) try {
    const { url } = await mcpAuth().api.oauth2Consent({ body: { accept: answer === "allow", oauth_query: query }, headers: await headers() });
    if (url) next = url;
  } catch (error) {
    console.error("Connection answer failed", error instanceof Error ? error.name : "error");
  }
  redirect(next);
}

async function signedIn() {
  const { data } = await (await createClient()).auth.getClaims();
  return data?.claims.sub;
}

/** Settings: the address to paste, and the apps this person allowed. `apps` is null when they couldn't be read. */
export async function getConnections(): Promise<{ url: string; apps: ConnectedApp[] | null }> {
  const userId = await signedIn();
  return { url: connectorUrl(), apps: userId ? await connectedApps(userId).catch(() => null) : null };
}

export async function disconnect(clientId: string): Promise<{ ok: true } | { error: string }> {
  const userId = await signedIn();
  if (!userId) return { error: "Your session expired. Sign in again." };
  if (typeof clientId !== "string" || !clientId || clientId.length > 2000) return { error: "That app isn't connected." };
  try {
    await disconnectApp(userId, clientId);
    return { ok: true };
  } catch {
    return { error: "Couldn't disconnect it. Try again." };
  }
}
