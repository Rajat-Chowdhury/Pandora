import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../login/actions";

export const metadata = { title: "Graph · DesignKit" };

const emptyGraph = String.raw`  ·       ·
     ◇ ── ·
  ·    ╲
         ·`;

// Placeholder shell until the graph lands in Phase 3.
export default function AppPage() {
  return (
    <main className="flex flex-1 flex-col">
      <header className="flex h-12 items-center justify-between border-b px-4">
        <span className="font-mono text-[11px] uppercase tracking-[0.04em]">◇ DesignKit</span>
        <form action={signOut}>
          <Button variant="ghost" size="sm" type="submit">
            Sign out
          </Button>
        </form>
      </header>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
        <pre aria-hidden className="font-mono text-xs leading-tight text-muted-foreground">{emptyGraph}</pre>
        <h1 className="text-3xl">Your graph is empty</h1>
        <Suspense fallback={<p className="min-h-5 text-sm text-muted-foreground">Loading…</p>}>
          <SignedInAs />
        </Suspense>
      </div>
    </main>
  );
}

async function SignedInAs() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) redirect("/login?next=/app"); // proxy.ts is only an optimistic check
  return (
    <p className="min-h-5 text-sm text-muted-foreground">
      Signed in as {String(data.claims.email ?? "you")}. Saving links arrives in Phase 2.
    </p>
  );
}
