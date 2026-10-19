"use client";

import Image from "next/image";
import { useEffect, useState, type CSSProperties } from "react";
import { Link2, Search, Share2, Sparkles, Tags } from "lucide-react";
import { AI_LOGOS } from "@/lib/ai-logos";
import { siBehance, siDribbble, siFigma, siFramer, siInstagram, siPinterest, siReaddotcv, siX, siYoutube, type SimpleIcon } from "simple-icons";

const STEPS = [
  { title: "Save a link", body: "Paste it into the Add box with a few words, share it from your phone, or import your bookmarks.", shot: "/product/capture-composer.webp", alt: "The Add box with a note and a link", fit: "contain" },
  { title: "Your AI tags it", body: "Pandora reads the page and your note, then files it under nested tags it already knows, so near-duplicates never start.", shot: "/product/search-results.webp", alt: "A saved reference with the tags sections/pricing, motion/interaction and tools/rive", fit: "cover" },
  { title: "Find it again", body: "Follow a tag across the graph, or ask in plain words. Matches light up and everything else fades back.", shot: "/product/graph-overview.webp", alt: "The graph of saved references grouped by tag", fit: "cover" },
] as const;
const NODES = [Link2, Share2, Sparkles, Tags, Search];
const NODE_STEP = [0, 0, 1, 1, 2];

type Logo = { name: string; step: number; path?: string; mask?: string; color?: string };
const brand = (icon: SimpleIcon): Logo => ({ name: icon.title, step: 0, path: icon.path, color: `#${icon.hex}` });
const ai = (name: keyof typeof AI_LOGOS): Logo => ({ name, step: 1, mask: AI_LOGOS[name] });
// Where links come from (step 1) around the AI services that tag them (step 2), with Pandora in the middle.
const LOGOS: (Logo | null)[] = [
  brand(siDribbble), brand(siBehance), brand(siPinterest), brand(siFigma), brand(siFramer),
  brand(siInstagram), ai("Gemini"), null, ai("OpenAI"), brand(siYoutube),
  brand(siX), ai("Groq"), ai("Anthropic"), ai("OpenRouter"), brand(siReaddotcv),
];

/**
 * How it works, after Lovable's "For building and beyond". On wide screens LandingMotion pins the section and
 * sends `landing-step` as you scroll; the buttons ask it to scroll to a step. Elsewhere the buttons switch directly.
 */
export function LandingSteps() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const onStep = (event: Event) => setStep((event as CustomEvent<number>).detail);
    addEventListener("landing-step", onStep);
    return () => removeEventListener("landing-step", onStep);
  }, []);
  const pick = (index: number) => { setStep(index); dispatchEvent(new CustomEvent("landing-step-go", { detail: index })); };

  return <div className="landing-how" data-step={step}>
    <div className="landing-how-copy">
      <div>
        <h2 id="how-title">How it works</h2>
        <p>Three steps. The middle one happens without you.</p>
      </div>
      <ol className="landing-step-list">
        {STEPS.map((item, index) => <li key={item.title} data-active={step === index || undefined}>
          <button type="button" aria-current={step === index ? "step" : undefined} onClick={() => pick(index)}>{item.title}</button>
          <p hidden={step !== index}>{item.body}</p>
          <span aria-hidden className="landing-step-line" />
        </li>)}
      </ol>
    </div>
    <div className="landing-how-art">
      <figure className="landing-stage" hidden={step !== 0}>
        <div className="landing-stage-ghosts" aria-hidden><span /><span /><span /><span /><span /><span /></div>
        <svg className="landing-orbit" viewBox="0 0 600 300" preserveAspectRatio="none" aria-hidden><ellipse cx="300" cy="150" rx="290" ry="70" /></svg>
        <div className="landing-window">
          <div className="landing-window-bar" aria-hidden><span /><span /><span /><p>pandora.app</p></div>
          <div className="landing-window-body">
            {STEPS.map((item, index) => <Image key={item.shot} src={item.shot} alt={step === index ? item.alt : ""} fill sizes="480px" data-fit={item.fit} data-on={step === index || undefined} />)}
          </div>
        </div>
        <div className="landing-nodes" aria-hidden>{NODES.map((Icon, i) => <span key={i} data-on={NODE_STEP[i] === step || undefined}><Icon className="size-4" /></span>)}</div>
      </figure>
      <NetworkGlobe hidden={step !== 1} />
      <ul hidden={step !== 2} className="landing-logos" aria-label="Save from anywhere, tagged by the AI service you choose">
        {LOGOS.map((logo, i) => logo
          ? <li key={logo.name} data-on style={{ "--brand-color": logo.color || "var(--workspace-peach)" } as CSSProperties}>
            {logo.path ? <svg viewBox="0 0 24 24" role="img" aria-label={logo.name}><path d={logo.path} /></svg>
              : <span role="img" aria-label={logo.name} className="landing-mask" style={{ maskImage: `url(${logo.mask})` }} />}
          </li>
          : <li key={i} className="landing-logo-brand" data-on><span role="img" aria-label="Pandora" className="brand-icon size-9" /></li>)}
      </ul>
    </div>
  </div>;
}

function NetworkGlobe({ hidden }: { hidden: boolean }) {
  const points = Array.from({ length: 96 }, (_, i) => {
    const y = 1 - 2 * (i + .5) / 96;
    const radius = Math.sqrt(1 - y * y);
    const angle = i * 2.39996;
    return { x: Number((300 + 190 * radius * Math.cos(angle)).toFixed(3)), y: Number((250 + 190 * y).toFixed(3)), z: Number((radius * Math.sin(angle)).toFixed(3)) };
  });
  return <figure hidden={hidden} className="landing-globe" aria-label="AI connects references into a network of related tags" role="img">
    <svg viewBox="0 0 600 500" aria-hidden>
      <defs><linearGradient id="tag-arc"><stop stopColor="var(--workspace-pink)" /><stop offset="1" stopColor="var(--workspace-blue)" /></linearGradient></defs>
      {points.map((point, i) => <g key={i} opacity={.2 + (point.z + 1) * .3}>
        {points.slice(i+1).filter(other => Math.hypot(point.x-other.x, point.y-other.y) < 63 && Math.abs(point.z-other.z) < .45).map((other,j) => <path key={j} d={`M${point.x},${point.y} L${other.x},${other.y}`} />)}
        <circle cx={point.x} cy={point.y} r="2" />
      </g>)}
      <path className="landing-globe-arc" d="M145 190 Q330 70 466 300" />
      <circle className="landing-globe-start" cx="145" cy="190" r="5" /><circle className="landing-globe-end" cx="466" cy="300" r="5" />
    </svg>
  </figure>;
}
