import { redirect } from "next/navigation";
import { Suspense } from "react";
import { preconnect } from "react-dom";
import { AiConnectNotice } from "@/components/ai-connect-notice";
import { Workspace } from "@/components/workspace";
import { WorkspaceScreen } from "@/components/workspace-loader";
import type { GraphItem } from "@/lib/graph";
import { avatarSrc, isAvatar } from "@/lib/avatar";
import { createClient } from "@/lib/supabase/server";
import { readExportRows } from "@/lib/export";
import { signOut } from "../login/actions";
import { accountIdentity } from "@/lib/auth-entry";

export const metadata = { title: "Graph · Pandora" };

export default function AppPage({ searchParams }: PageProps<"/app">) {
  // Thumbnails load on hover (D-158): an open connection to storage makes that first image fast.
  preconnect(process.env.NEXT_PUBLIC_SUPABASE_URL!, { crossOrigin: "anonymous" });
  return <main className="h-dvh"><WorkspaceScreen><Suspense fallback={null}><SignedInWorkspace searchParams={searchParams} /></Suspense></WorkspaceScreen></main>;
}

async function SignedInWorkspace({ searchParams }: Pick<PageProps<"/app">, "searchParams">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) redirect("/login?next=/app");

  const [{ add, ai }, { data: profile }] = await Promise.all([
    searchParams,
    supabase.from("profiles").select("display_name,avatar,interests,onboarded_at,share_prompted_at").maybeSingle(),
  ]);
  // First run (D-196): onboarding once, keeping a shared link and the AI connect result.
  if (!profile?.onboarded_at) {
    const params = new URLSearchParams();
    if (typeof add === "string") params.set("next", `/app?add=${encodeURIComponent(add)}`);
    if (typeof ai === "string") params.set("ai", ai);
    redirect(`/app/welcome${params.size ? `?${params}` : ""}`);
  }
  // The tabs and profile render now; the library streams in behind the canvas loader (D-234).
  const library = loadLibrary(supabase, typeof add === "string" ? add : undefined, !profile.share_prompted_at);
  const google = data.claims.user_metadata?.avatar_url ?? data.claims.user_metadata?.picture;
  const avatar = isAvatar(profile.avatar) ? avatarSrc(profile.avatar) : typeof google === "string" && google.startsWith("https://") ? google : undefined;
  return <><AiConnectNotice result={typeof ai === "string" ? ai : undefined} /><Workspace accountId={data.claims.sub} email={String(data.claims.email ?? "Your account")} name={profile.display_name ?? undefined} avatarUrl={avatar} profileAvatar={isAvatar(profile.avatar) ? profile.avatar : undefined} interests={profile.interests ?? []} identity={accountIdentity(data.claims)} signOutAction={signOut} library={library} /></>;
}

async function loadLibrary(supabase: Awaited<ReturnType<typeof createClient>>, sharedUrl: string | undefined, notAsked: boolean) {
  const [tags, rows, links] = await Promise.all([
    readExportRows((from,to)=>supabase.from("tags").select("path,color").order("path").range(from,to)),
    // Reads include grandfathered libraries; cluster rendering if large legacy graphs need it.
    readExportRows((from,to)=>supabase.from("items").select("id,url,title,description,note,site_name,thumb_path,needs_tag,health,favorite,created_at,item_tags(position,tags(path))").order("created_at").order("id").range(from,to)),
    readExportRows((from,to)=>supabase.from("item_links").select("source_id,target_id").order("source_id").order("target_id").range(from,to)),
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
    favorite: r.favorite,
    added: r.created_at,
    tags: [...r.item_tags].sort((a, b) => a.position - b.position).flatMap((it) => (it.tags ? [it.tags.path] : [])),
  }));
  return {
    existingTags: (tags ?? []).map((t) => t.path),
    rootColors: (tags ?? []).flatMap((t) => (t.color ? [[t.path, t.color] as [string, string]] : [])),
    itemCount: items.length,
    items,
    links: (links ?? []).map((l) => ({ source: l.source_id, target: l.target_id })),
    sharedUrl,
    // D-213: once the library reaches 5 links, ask once to share Pandora.
    askToShare: items.length >= 5 && notAsked,
  };
}
