"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Use cases, not testimonials: every number is a product fact.
const STORIES = [
  { who: "Product designer", line: "Onboarding screenshots used to live in six folders. Now one search finds the progress-step pattern from last spring.", stats: [["1 search", "instead of six folders"], ["Nested tags", "like forms/steps"]] },
  { who: "Motion designer", line: "Every scroll study and page transition sits on one graph. Following motion/scroll shows the whole thread at once.", stats: [["2,000", "links and the graph still pans smoothly"], ["Drag", "any node to regroup"]] },
  { who: "Studio lead", line: "Mood boards start from a tag, not a blank page. The team exports a tag as Markdown and pastes it into the brief.", stats: [["3 formats", "JSON, CSV and Markdown"], ["Bookmarks", "import from any browser"]] },
  { who: "Student", line: "A free Gemini or Groq key covers the tagging. When one runs out for the day, Pandora moves to the next on its own.", stats: [["5 AI services", "with automatic fallback"], ["Free", "to start"]] },
];

/** Use-case cards. LandingMotion pans the track on scroll on wide screens; otherwise it is a scroll-snap row with buttons. */
export function LandingStories() {
  const row = useRef<HTMLUListElement>(null);
  const scroll = (direction: number) => {
    const card = row.current!.querySelector("li")!;
    row.current!.scrollBy({ left: direction * (card.offsetWidth + 16), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  return <>
    <ul ref={row} className="landing-stories" aria-label="How people use Pandora">
      {STORIES.map(story => <li key={story.who}>
        <article className="card-glow relative">
          <h3>{story.who}</h3>
          <blockquote>{story.line}</blockquote>
          <dl>{story.stats.map(([value, label]) => <div key={value}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </article>
      </li>)}
    </ul>
    <div className="landing-stories-nav">
      <button type="button" aria-label="Previous story" onClick={() => scroll(-1)}><ChevronLeft aria-hidden className="size-4" /></button>
      <button type="button" aria-label="Next story" onClick={() => scroll(1)}><ChevronRight aria-hidden className="size-4" /></button>
    </div>
  </>;
}
