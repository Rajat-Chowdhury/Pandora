"use client";

import { ChevronDown, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { FORCE_RANGES, graphView, type GraphView } from "@/lib/graph-view";
import { rootColor } from "@/lib/tags";

export type GraphFiltersProps = {
  view: GraphView;
  onViewChange: (patch: Partial<GraphView>) => void;
  counts: { favorites: number; dead: number; untagged: number };
  /** Present only while an AI is answering (D-108). */
  onTagUntagged?: () => void;
  tagging?: boolean;
  onRemoveDead: () => void;
  /** Opens Manage tags: rename, merge, look-alike tags (D-147). */
  onManageTags?: () => void;
};

const TOGGLES = [
  ["tags", "Tags"],
  ["orphans", "Orphans"],
  ["manual", "Manual links"],
  ["arrows", "Arrows"],
] as const;
const FORCES = [
  ["repel", "Repel"],
  ["distance", "Link distance"],
  ["pull", "Centre pull"],
] as const;

/** Obsidian-style Filters panel (Phase 3 slice 2, D-109): what's shown, Dead / Untagged views, forces and colour groups. */
export function GraphFilters({ view, onViewChange, counts, onTagUntagged, tagging, onRemoveDead, onManageTags }: GraphFiltersProps) {
  const [draft, setDraft] = useState("");
  const [sure, setSure] = useState(false);
  const addGroup = () => {
    const q = draft.trim();
    if (q && !view.groups.includes(q)) onViewChange({ groups: [...view.groups, q] });
    setDraft("");
  };

  return (
    <div className="space-y-5">
      <fieldset className="divide-y rounded-lg border px-4">
        <legend className="sr-only">Show on the graph</legend>
        {TOGGLES.map(([key, name]) => (
          <label key={key} className="flex min-h-12 items-center justify-between gap-6 text-sm">
            <span>{name}</span>
            <Switch checked={view[key]} onCheckedChange={(on) => onViewChange({ [key]: on })} />
          </label>
        ))}
      </fieldset>

      <section aria-labelledby="filters-view" className="graph-filter-views space-y-2">
        <h3 id="filters-view" className="text-xs text-muted-foreground">Show</h3>
        <SegmentedControl label="Show" value={view.show} onValueChange={(value) => { setSure(false); onViewChange({ show: value as GraphView["show"] }); }} options={[{ value: "all", label: "Everything" }, { value: "favorites", label: `Favourites (${counts.favorites})` }, { value: "dead", label: `Dead (${counts.dead})` }, { value: "untagged", label: `Untagged (${counts.untagged})` }]} />
        <div className="grid">
          <p aria-hidden={view.show !== "all"} className={`col-start-1 row-start-1 text-xs leading-5 text-muted-foreground ${view.show !== "all" ? "invisible" : ""}`}>Show all your saved links, including dead links and links without tags.</p>
          <p aria-hidden={view.show !== "favorites"} className={`col-start-1 row-start-1 text-xs leading-5 text-muted-foreground ${view.show !== "favorites" ? "invisible" : ""}`}>{counts.favorites ? "Only the links you've hearted." : "No favourites yet. Tap the heart on a link's card to add one."}</p>
          <div inert={view.show !== "dead"} aria-hidden={view.show !== "dead"} className={`col-start-1 row-start-1 ${view.show !== "dead" ? "invisible" : ""}`}>
          {counts.dead ? (
            <Button variant="outline" size="sm" className={sure ? "w-full gap-1.5 text-destructive" : "w-full gap-1.5"} onClick={() => (sure ? (setSure(false), onRemoveDead()) : setSure(true))}>
              <Trash2 aria-hidden className="size-3.5" />
              {sure ? `Remove ${counts.dead} for good?` : `Remove all ${counts.dead} dead links`}
            </Button>
          ) : (
            <p className="text-xs leading-5 text-muted-foreground">No dead links. Each link is checked once a month when you open Pandora.</p>
          )}
          </div>
          <div inert={view.show !== "untagged"} aria-hidden={view.show !== "untagged"} className={`col-start-1 row-start-1 ${view.show !== "untagged" ? "invisible" : ""}`}>
          {onTagUntagged ? (
            <Button variant="outline" size="sm" className="w-full gap-1.5" disabled={tagging || !counts.untagged} onClick={onTagUntagged}>
              <Sparkles aria-hidden className="size-3.5" />
              {tagging ? "Your AI is tagging…" : `Tag all ${counts.untagged} with AI`}
            </Button>
          ) : (
            <p className="text-xs leading-5 text-muted-foreground">Connect an AI in Settings to tag these in one go, or tag them from their cards.</p>
          )}
          </div>
        </div>
      </section>

      <Collapsible className="space-y-3">
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="group w-full justify-between px-0">
            Advanced<ChevronDown aria-hidden className="size-4 group-data-[state=open]:rotate-180" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <section aria-labelledby="filters-forces" className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 id="filters-forces" className="text-xs text-muted-foreground">Forces</h3>
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => onViewChange({ repel: graphView.repel.defaultValue, distance: graphView.distance.defaultValue, pull: graphView.pull.defaultValue })}>
                Reset
              </Button>
            </div>
            {FORCES.map(([key, name]) => (
              <label key={key} className="block space-y-2 text-sm">
                <span className="flex justify-between">
                  {name}
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">{view[key]}</span>
                </span>
                <Slider aria-label={name} value={[view[key]]} {...FORCE_RANGES[key]} onValueChange={([v]) => onViewChange({ [key]: v })} />
              </label>
            ))}
          </section>

        </CollapsibleContent>
      </Collapsible>

      <section aria-labelledby="filters-groups" className="space-y-2">
        <h3 id="filters-groups" className="text-xs text-muted-foreground">Groups: links matching a search take its colour</h3>
        {view.groups.length > 0 && (
          <ul className="space-y-1">
            {view.groups.map((g, i) => (
              <li key={g} className="flex items-center gap-2 text-sm">
                <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: rootColor(i + 2) }} />
                <span className="min-w-0 flex-1 truncate">{g}</span>
                <Button variant="ghost" size="icon" className="size-7" aria-label={`Remove group “${g}”`} onClick={() => onViewChange({ groups: view.groups.filter((x) => x !== g) })}>
                  <X aria-hidden className="size-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          <label htmlFor="new-group" className="sr-only">New group search</label>
          <Input id="new-group" value={draft} placeholder="e.g. glass, motion…" className="h-9" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addGroup())} />
          <Button variant="outline" size="sm" className="h-9 gap-1" disabled={!draft.trim()} onClick={addGroup}>
            <Plus aria-hidden className="size-3.5" /> Add
          </Button>
        </div>
      </section>
      {onManageTags && (
        <Button variant="outline" size="sm" className="w-full" onClick={onManageTags}>
          Manage tags…
        </Button>
      )}
    </div>
  );
}
