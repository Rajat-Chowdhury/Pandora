import { redirect } from "next/navigation";
import { Suspense } from "react";
import { preconnect } from "react-dom";
import { AiConnectNotice } from "@/components/ai-connect-notice";
import { Workspace } from "@/components/workspace";
import type { GraphItem } from "@/lib/graph";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../login/actions";

export const metadata = { title: "Graph · Pandora" };

export default function AppPage({ searchParams }: PageProps<"/app">) {
  // Thumbnails load on hover (D-158): an open connection to storage makes that first image fast.
  preconnect(process.env.NEXT_PUBLIC_SUPABASE_URL!, { crossOrigin: "anonymous" });
  return <main className="h-dvh"><Suspense fallback={<p role="status" className="p-6 text-sm text-muted-foreground">Loading workspace…</p>}><SignedInWorkspace searchParams={searchParams} /></Suspense></main>;
}

async function SignedInWorkspace({ searchParams }: Pick<PageProps<"/app">, "searchParams">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) redirect("/login?next=/app");

  const [{ add, ai }, { data: tags }, { data: rows }, { data: links }] = await Promise.all([
    searchParams,
    supabase.from("tags").select("path,color").order("path"),
    // shortcut: loads the whole library for the graph; paginate or cluster past a few thousand links
    supabase.from("items").select("id,url,title,description,note,site_name,thumb_path,needs_tag,health,created_at,item_tags(position,tags(path))").order("created_at"),
    supabase.from("item_links").select("source_id,target_id"),
  ]);
  const items: GraphItem[] = (rows ?? []).map((r) => ({
    id: r.id,
    url: r.url,
    title: r.title ?? new URL(r.url).hostname,
    description: r.description,
    note: r.note,
    host: r.site_name ?? new URL(r.url).hostname.replace(/^www\./, ""),
    thumb: r.thumb_path,
    needsTag: r.needs_tag,
    health: r.health as GraphItem["health"],
    added: r.created_at,
    tags: [...r.item_tags].sort((a, b) => a.position - b.position).flatMap((it) => (it.tags ? [it.tags.path] : [])),
  }));
  const library = {
    existingTags: (tags ?? []).map((t) => t.path),
    rootColors: (tags ?? []).flatMap((t) => (t.color ? [[t.path, t.color] as [string, string]] : [])),
    itemCount: items.length,
    items,
    links: (links ?? []).map((l) => ({ source: l.source_id, target: l.target_id })),
    sharedUrl: typeof add === "string" ? add : undefined,
  };
  const avatar = data.claims.user_metadata?.avatar_url ?? data.claims.user_metadata?.picture;
  return <><AiConnectNotice result={typeof ai === "string" ? ai : undefined} /><Workspace email={String(data.claims.email ?? "Your account")} avatarUrl={typeof avatar === "string" && avatar.startsWith("https://") ? avatar : undefined} signOutAction={signOut} library={library} /></>;
}
