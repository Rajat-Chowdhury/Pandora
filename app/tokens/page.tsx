import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Workspace } from "@/components/workspace";
import { ColorTokenShowcase } from "@/components/color-token-showcase";
import { parseColorTokens, tagPalette } from "@/lib/color-tokens";

export const metadata = { title: "Tokens · Pandora" };

// Design-review page for Checkpoint 0 and later UI reviews. Mirrors docs/DESIGN_SYSTEM.md.
// The colour reference is generated from app/colors.css, so it cannot drift from the tokens.
const colorLayers = parseColorTokens(readFileSync(join(process.cwd(), "app/colors.css"), "utf8"));

const type = [
  ["Display · heading 60", "font-heading text-4xl leading-[1.05] sm:text-6xl", "Every inspiration, connected"],
  ["H2 · heading 36", "font-heading text-4xl", "Motion studies"],
  ["Card title · sans 16", "text-base", "Magic UI — animated components"],
  ["Body · sans 14", "text-sm text-ink/82", "Saved from X while scrolling. Shimmer border on hover."],
  ["Label · mono 11", "font-mono text-[11px] uppercase tracking-[0.04em] text-ink-muted", "components / buttons · 24 items"],
] as const;

function Label({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-4 font-mono text-[11px] uppercase tracking-[0.04em] text-ink-muted">{children}</h2>
  );
}

export default function TokensPage() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-14 px-4 py-12 sm:px-8">
      <header className="space-y-2">
        <h1 className="text-4xl">Tokens</h1>
        <p className="text-sm text-ink-muted">Dark Lovable-inspired surfaces, cream typography and soft workspace colour.</p>
      </header>

      <section aria-label="Colour tokens">
        <Label>Colour · primitives, semantic, component</Label>
        <ColorTokenShowcase layers={colorLayers} />
      </section>

      <section>
        <Label>Content palette · root tags</Label>
        <div className="flex flex-wrap gap-4">
          {tagPalette.hues.map((h) => (
            <div key={h} className="flex flex-col items-center gap-1.5">
              {[0, 1, 2].map((depth) => (
                <span key={depth} className="size-5 rounded-full" style={{ background: `oklch(${(tagPalette.lightness - tagPalette.depthStep * depth).toFixed(2)} ${tagPalette.chroma} ${h})` }} />
              ))}
              <span className="font-mono text-[11px] text-ink-muted">{h}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-ink-muted">Rows: root, depth 1, depth 2 (L −0.06 per level).</p>
      </section>

      <section>
        <Label>Type</Label>
        <div className="divide-y rounded-xl border">
          {type.map(([name, cls, sample]) => (
            <div key={name} className="grid gap-1 p-4 sm:grid-cols-[180px_1fr] sm:items-baseline">
              <span className="font-mono text-[11px] text-ink-muted">{name}</span>
              <span className={cls}>{sample}</span>
            </div>
          ))}
          <div className="grid gap-1 p-4 sm:grid-cols-[180px_1fr] sm:items-baseline">
            <span className="font-mono text-[11px] text-ink-muted">Accent · heading italic</span>
            <span className="font-heading text-4xl italic">found it again.</span>
          </div>
        </div>
      </section>

      <section>
        <Label>Controls</Label>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-surface p-4">
          <Button>Add inspiration</Button>
          <Button variant="outline">Import</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="destructive">Delete</Button>
          <Input className="w-56" placeholder="Search files…" aria-label="Search files" />
          <label className="flex items-center gap-2 text-sm">
            <Switch defaultChecked /> Tags
          </label>
        </div>
      </section>

      <section id="workspace" aria-label="Workspace preview">
        <Label>Workspace · interactive UI preview</Label>
        <div className="h-[min(640px,100dvh)] overflow-hidden rounded-xl border">
          {/* Filters live in the URL (nuqs), which needs a Suspense boundary under Cache Components. */}
          <Suspense>
            <Workspace accountId="preview" email="preview@example.com" identity={{ provider: "google", account: "preview@example.com" }} avatarUrl="/avatar/gaze/sprout" profileAvatar="gaze/sprout" library={{ itemCount: 0, existingTags: ["motion", "motion/scroll", "components/buttons"], rootColors: [["motion", "var(--color-brand-rust)"], ["components", "var(--color-brand-blue)"]] }} />
          </Suspense>
        </div>
      </section>

      <section>
        <Label>ASCII ramp</Label>
        <pre className="rounded-xl border bg-surface p-4 font-mono text-sm text-ink/82" aria-label="ASCII character ramp from dark to light">
          {" .:-=+*#%@"}
        </pre>
      </section>
    </main>
  );
}
