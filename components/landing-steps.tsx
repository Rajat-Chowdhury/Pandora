"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { AddTextField } from "@/components/add-text-field";
import { AiStatusIcon } from "@/components/ai-status-icon";
import { AddComposer } from "@/components/add-composer";
import { DockAura } from "@/components/dock-aura";
import { FavoriteToggle } from "@/components/favorite-button";
import { ReferenceCard, AddToMine } from "@/components/reference-card";
import { SearchComposer } from "@/components/search-composer";
import { Button } from "@/components/ui/button";
import { TagViewTabs } from "@/components/tag-view-tabs";
import { LinkThumb } from "@/components/link-thumb";
import samples from "@/lib/landing-samples.json";
import { searchItems } from "@/lib/graph";
import { toPopular } from "@/lib/popular";

const Graph = dynamic(() => import("@/components/graph-canvas"), { ssr: false });
const Mesh = dynamic(() => import("@/components/workspace-mesh"), { ssr: false });
const { items, rootColors } = toPopular(samples);
const sample = items[8];
const popularSample = items[11];
const favouriteSample = items[14];
const graphItems = items.slice(0, 24);
const scenePadding = { top: 40, bottom: 40, side: 36 };
const backdropItems = [0, 8, 13, 14, 21, 35].map(index => items[index]);
const backdropPositions = [[14, 16], [86, 16], [12, 50], [88, 50], [14, 84], [86, 84]];
const roots = new Map(rootColors);
const tags = [...new Set(items.flatMap(item => item.tags))];
const STEPS = [
  { id: "save", title: "Save a link", body: "Paste a link with a few words and any tags you already have in mind." },
  { id: "tag", title: "Your AI tags it", body: "Your AI connects the reference to related tags. Hover a node to take a closer look." },
  { id: "find", title: "Find it again", body: "Search in plain words, or follow a tag back to the reference you remember." },
  { id: "popular", title: "Explore Popular", body: "Find something new in Popular and add it to your own collection." },
  { id: "favourite", title: "Mark your favourite resources", body: "Heart the references you keep coming back to, so they are always close at hand." },
];

export function LandingSteps() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const onStep = (event: Event) => setStep((event as CustomEvent<number>).detail);
    addEventListener("landing-step", onStep);
    return () => removeEventListener("landing-step", onStep);
  }, []);
  const pick = (index: number) => {
    setStep(index);
    document.getElementById("how-" + STEPS[index].id)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  return <div className="landing-how" data-step={step}>
    <div className="landing-how-copy">
      <div><h2 id="how-title">How it works</h2><p>From your first link to your next idea.</p></div>
      <ol className="landing-step-list">{STEPS.map((item, index) => <li key={item.id} data-active={step === index || undefined}>
        <button type="button" aria-controls={"how-" + item.id} aria-current={step === index ? "step" : undefined} onClick={() => pick(index)}>{item.title}</button>
        <p hidden={step !== index}>{item.body}</p><span aria-hidden className="landing-step-line" />
      </li>)}</ol>
      <p className="landing-flow-note">Try the controls. This is a sample collection; nothing is saved.</p>
    </div>
    <div className="landing-how-art">
      <Scene index={0}>{active => <SaveDemo active={active} />}</Scene>
      <Scene index={1}>{active => <>{active && <Graph items={graphItems} rootColors={rootColors} query="" readOnly wheelZoom={false} gestures={false} padding={scenePadding} focusId={sample.id} focusOverview />}<p className="landing-flow-hint">Hover or tap nodes to inspect</p></>}</Scene>
      <Scene index={2}>{active => <FindDemo active={active} onAdd={() => pick(0)} />}</Scene>
      <Scene index={3}>{active => <>{active && <PopularBackdrop />}<PopularDemo /></>}</Scene>
      <Scene index={4}>{() => <FavouriteDemo />}</Scene>
    </div>
  </div>;
}

/** Six shared thumbnail cards give this illustration a web without running another simulation. */
function PopularBackdrop() {
  return <div aria-hidden inert className="landing-flow-popular-graph pointer-events-none absolute inset-0">
    <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none">
      {backdropPositions.map(([x, y], index) => <line key={index} x1={x} y1={y} x2="50" y2="50" stroke="var(--line-strong)" strokeWidth=".15" />)}
      {[12, 50, 88].map(y => <circle key={y} cx="50" cy={y} r=".7" fill="var(--workspace-canvas)" stroke="var(--workspace-blue)" strokeWidth=".2" />)}
      <path d="M50 12V88" stroke="var(--line-strong)" strokeWidth=".15" />
    </svg>
    {backdropItems.map((item, index) => <div key={item.id} className="landing-popular-mini" style={{ left: backdropPositions[index][0] + "%", top: backdropPositions[index][1] + "%" }}>
      <LinkThumb src={item.preview} host={item.host} seed={item.id} />
      <p>{item.tags[0]}</p>
    </div>)}
  </div>;
}

/** Keep local edits when scrolling away; only the visible scene runs a mesh or force graph. */
function Scene({ index, children }: { index: number; children: (active: boolean) => ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => { const entry = entries.at(-1)!; setActive(entry.isIntersecting); if (entry.isIntersecting) setSeen(true); });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return <div className="landing-flow-step"><div className="landing-mobile-step-copy"><h3>{STEPS[index].title}</h3><p>{STEPS[index].body}</p></div><section ref={ref} id={"how-" + STEPS[index].id} className={"landing-flow-scene landing-flow-" + STEPS[index].id} aria-label={STEPS[index].title + " demo"}>
    {(index === 0 || index === 2 || index === 4) && active && <div aria-hidden className="workspace-aura workspace-empty-aura landing-flow-mesh pointer-events-none absolute -z-10"><Mesh /></div>}
    {/* Static collections reserve their intrinsic height before a visitor jumps past them. */}
    {seen || index >= 3 ? children(active) : <p className="landing-flow-hint">{STEPS[index].title}</p>}
  </section></div>;
}

function SaveDemo({ active }: { active: boolean }) {
  const [text, setText] = useState("A landing page reference for my next project.");
  const [links, setLinks] = useState([sample.url]);
  const [selected, setSelected] = useState(sample.tags);
  const [tagMode, setTagMode] = useState(false);
  const [saved, setSaved] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  return <div className="landing-flow-composer workspace" data-populated="true" data-loading="true">
    <div className="workspace-dock-shell relative isolate mx-auto w-full" data-mode="composer">
      <DockAura active={active} />
      <AddComposer links={links} onLinksChange={setLinks} tags={selected} onTagsChange={setSelected} rootColors={roots} existingTags={tags}
        tagMode={tagMode} onTagModeChange={next => { setTagMode(next); if (!next) input.current?.focus(); }}
        submitDisabled={!links.length && !text.trim()} onSubmit={() => setSaved(true)}
        status={<AiStatusIcon available message="Sample AI is ready. This demo does not call an AI service." />}
        input={<><label htmlFor="how-add-text" className="sr-only">Links, and what they are</label><AddTextField ref={input} id="how-add-text"
          onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }}
          value={text} onChange={event => { setText(event.target.value); setSaved(false); }} placeholder="Paste links—be as descriptive as possible…" /></>} />
    </div>
    <p role="status" className="landing-flow-status">{saved ? "Added to this demo. Your AI takes it from here." : "Add a note, change the tags, then try Add."}</p>
  </div>;
}

function FindDemo({ active, onAdd }: { active: boolean; onAdd: () => void }) {
  const [query, setQuery] = useState("motion");
  const [submitted, setSubmitted] = useState("motion");
  const [height, setHeight] = useState(58);
  const inputRef = useRef<HTMLTextAreaElement>(null), dockRef = useRef<HTMLDivElement>(null);
  const found = searchItems(items, submitted);
  const results = items.filter(item => !found || found.has(item.id));
  return <div className="landing-flow-composer workspace" data-populated="true" data-loading="true">
    <p role="status" className="landing-flow-status">{results.length} matching references</p>
    <div className="workspace-dock-shell relative isolate mx-auto w-full" data-mode="composer"><DockAura active={active} height={height} /><SearchComposer value={query} onChange={setQuery} onSubmit={() => setSubmitted(query)} pending={false} onAdd={onAdd} filtersOpen={false} onFit={() => { setQuery(""); setSubmitted(""); }} canFit inputRef={inputRef} dockRef={dockRef} onHeight={setHeight} /></div>
    <ul className="landing-flow-results">{results.slice(0, 3).map(item => <li key={item.id}>{item.title}</li>)}</ul>
    {!results.length && <p className="landing-flow-status">Try “motion”, “pricing” or “onboarding”.</p>}
  </div>;
}

function PopularDemo() {
  const [added, setAdded] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const [cardTags, setCardTags] = useState(popularSample.tags);
  const [deleted, setDeleted] = useState(false);
  return <div className="landing-flow-collection workspace">
    <TagViewTabs value="popular" onValueChange={() => {}} popularOnly />
    {deleted ? <Button variant="outline" onClick={() => setDeleted(false)}>Restore demo card</Button> : <ReferenceCard item={{ ...popularSample, tags: cardTags }} roots={roots} editable existingTags={tags} favoriteAction={<FavoriteToggle title={popularSample.title} on={favorite} onToggle={() => setFavorite(!favorite)} />} onSaveTags={async next => { setCardTags(next); return { ok: true }; }} onRetag={async () => { const next = [...new Set([...cardTags, "visual/branding"])]; setCardTags(next); return { tags: next }; }} onDelete={() => setDeleted(true)} tagContent={added ? <Button variant="outline" size="sm" className="h-auto min-h-8 whitespace-normal" disabled><Check aria-hidden />Added to your demo collection</Button> : <AddToMine onAdd={async () => { setAdded(true); }} />} />}
    <p role="status" className="landing-flow-status">{added ? "One reference added locally. No account needed to try it." : "A little inspiration from the community."}</p>
  </div>;
}
function FavouriteDemo() {
  const [favorite, setFavorite] = useState(false);
  const [cardTags, setCardTags] = useState(favouriteSample.tags);
  const [deleted, setDeleted] = useState(false);
  const collection = useRef<HTMLDivElement>(null);
  const demonstrated = useRef(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const observer = new IntersectionObserver(entries => {
      const entry = entries.at(-1)!;
      clearTimeout(timer);
      if (entry.intersectionRatio >= 0.6 && !demonstrated.current) timer = setTimeout(() => {
        if (demonstrated.current) return;
        demonstrated.current = true;
        setFavorite(true);
      }, 200);
    }, { threshold: 0.6 });
    observer.observe(collection.current!);
    return () => { clearTimeout(timer); observer.disconnect(); };
  }, []);
  return <div ref={collection} className="landing-flow-collection workspace">{deleted ? <Button variant="outline" onClick={() => setDeleted(false)}>Restore demo card</Button> : <ReferenceCard item={{ ...favouriteSample, tags: cardTags }} roots={roots} editable existingTags={tags} onSaveTags={async next => { setCardTags(next); return { ok: true }; }} onRetag={async () => { const next = [...new Set([...favouriteSample.tags, "motion/interaction"])]; setCardTags(next); return { tags: next }; }} onDelete={() => setDeleted(true)} favoriteAction={<FavoriteToggle title={favouriteSample.title} on={favorite} onToggle={() => { demonstrated.current = true; setFavorite(!favorite); }} />} />}<p role="status" className="landing-flow-status">{favorite ? "In your demo favourites. Click the heart to remove it." : "Keep a good reference close. Try the heart."}</p><p className="landing-flow-status">Demo edits stay on this page; nothing is saved to your account.</p></div>;
}
