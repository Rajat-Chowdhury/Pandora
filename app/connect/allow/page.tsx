import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { authOptions } from "@/lib/auth";
import { createClient } from "@/lib/db";
import { clientLabel, WRITE } from "@/lib/mcp-auth";
import { answerConnection } from "../actions";
import { ConnectShell, Consent, ConsentProblem } from "./consent";

export const metadata = { title: "Connect an app · Pandora", robots: { index: false } };

export default function ConnectPage({ searchParams }: PageProps<"/connect/allow">) {
  return <Suspense fallback={<ConnectShell title="Connect an app"><p role="status" className="-mt-6 text-sm text-ink-muted">Loading the request…</p></ConnectShell>}><Request searchParams={searchParams} /></Suspense>;
}

async function Request({ searchParams }: Pick<PageProps<"/connect/allow">, "searchParams">) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) for (const one of [value ?? []].flat()) params.append(key, one);
  // Only a request Pandora itself checked and signed is shown, so nobody can link to a made-up one.
  const query = params.toString();
  if (!params.has("sig") || !await verifyOAuthQueryParams(query, authOptions.secret ?? "").catch(() => false)) return <ConsentProblem />;

  const { data } = await (await createClient()).auth.getClaims();
  if (!data) redirect("/login");
  const app = await clientLabel(params.get("client_id") ?? "").catch(() => null);
  const back = URL.canParse(params.get("redirect_uri") ?? "") ? new URL(params.get("redirect_uri")!) : null;
  if (!app || !back) return <ConsentProblem />;
  const local = !back.protocol.startsWith("http") || ["localhost", "127.0.0.1", "[::1]"].includes(back.hostname);
  return <Consent app={app} canWrite={(params.get("scope") ?? "").split(" ").includes(WRITE)} email={data.claims.email} returnHost={local ? null : back.host} action={answerConnection} query={query} />;
}
