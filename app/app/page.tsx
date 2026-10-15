import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Workspace } from "@/components/workspace";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../login/actions";

export const metadata = { title: "Graph · DesignKit" };

export default function AppPage({ searchParams }: PageProps<"/app">) {
  return <main className="h-dvh"><Suspense fallback={<p role="status" className="p-6 text-sm text-muted-foreground">Loading workspace…</p>}><SignedInWorkspace searchParams={searchParams} /></Suspense></main>;
}

async function SignedInWorkspace({ searchParams }: Pick<PageProps<"/app">, "searchParams">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) redirect("/login?next=/app");

  const [{ add }, { data: tags }, { count }] = await Promise.all([
    searchParams,
    supabase.from("tags").select("path,color").order("path"),
    supabase.from("items").select("*", { count: "exact", head: true }),
  ]);
  const library = {
    existingTags: (tags ?? []).map((t) => t.path),
    rootColors: (tags ?? []).flatMap((t) => (t.color ? [[t.path, t.color] as [string, string]] : [])),
    itemCount: count ?? 0,
    sharedUrl: typeof add === "string" ? add : undefined,
  };
  return <Workspace email={String(data.claims.email ?? "Your account")} signOutAction={signOut} library={library} />;
}
