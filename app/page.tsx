import { LandingProductArt } from "@/components/landing-product-art";
import { Button } from "@/components/ui/button";
import { Instrument_Serif, Manrope } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { siArc, siFirefoxbrowser, siGooglechrome, siSafari } from "simple-icons";
import { Share2 } from "lucide-react";
import { LandingDemo } from "@/components/landing-demo";
import { LandingAurora } from "@/components/landing-aurora";
import { LandingFeedback } from "@/components/landing-feedback";
import { LandingMotion } from "@/components/landing-motion";
import { LandingShare } from "@/components/landing-share";
import { LandingSteps } from "@/components/landing-steps";
import { LandingStories } from "@/components/landing-stories";
import { AI_LOGOS } from "@/lib/ai-logos";
import { toPopular } from "@/lib/popular";
import seed from "@/lib/landing-samples.json";
import { LandingBubble } from "@/components/landing-bubble";
import { LandingMesh } from "@/components/landing-mesh";
import "./landing.css";

export const metadata = {
  title: "Pandora: save design inspiration and find it again",
  description: "Save the sites and details you love. Your own AI tags them, and a graph or a plain-language search brings them back when the next brief lands.",
};

const sample = toPopular(seed);
const BROWSERS = [siGooglechrome, siSafari, siFirefoxbrowser, siArc];
// The hero type from rajatchowdhury.vercel.app (D-201): Manrope headline, Instrument Serif italic accent words.
const manrope = Manrope({ subsets: ["latin"], variable: "--font-hero", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", variable: "--font-hero-serif", display: "swap" });

function Brand() {
  return <Link href="/" className="landing-brand"><span aria-hidden className="brand-icon size-6" />Pandora</Link>;
}

export default function Home() {
  return <LandingMotion>
    <a href="#main" className="landing-skip">Skip to content</a>
    <header className="landing-header">
      <Brand />
      <nav aria-label="Sections"><a href="#how">How it works</a><a href="#features">Features</a><a href="#stories">Stories</a></nav>
      <div className="landing-header-actions"><Button asChild variant="brand-outline" size="brand"><Link href="/login">Log in</Link></Button><Button asChild variant="brand" size="brand"><Link href="/signup">Get started</Link></Button></div>
    </header>

    <main id="main">
      <section className={`landing-hero ${manrope.variable} ${serif.variable}`} aria-labelledby="hero-title">
        <LandingAurora />
        <div className="landing-hero-copy">
          <h1 id="hero-title">Everything you noticed, <span className="landing-flow">finally in one place.</span></h1>
          <p className="landing-lede">Save the sites and details you notice. Your own AI tags them, and the graph brings them back when the next brief lands.</p>
          <div className="landing-cta"><Button asChild variant="brand" size="brand-lg"><Link href="/signup">Get started</Link></Button><Button asChild variant="brand-outline" size="brand-lg"><Link href="/login">Log in</Link></Button></div>
        </div>
        <LandingDemo items={sample.items} rootColors={sample.rootColors} />
      </section>

      <section className="landing-section landing-stack" data-stack aria-labelledby="cards-title">
        <div className="landing-heading landing-heading-center" data-reveal><h2 id="cards-title">One place for <span className="landing-sweep">everything you notice.</span></h2><p>Links, notes and tags live together, so a half-remembered detail is a few keystrokes away.</p></div>
        <div className="landing-cards" data-reveal>
          <article className="landing-card card-glow relative">
            <div className="landing-card-art landing-card-art-composer"><LandingProductArt kind="composer" /></div>
            <h3>Save in a second</h3><p>Paste a link with a few words about why. Add several at once, or share from your phone.</p>
          </article>
          <article className="landing-card card-glow relative">
            <div className="landing-card-art landing-card-art-tags"><LandingProductArt kind="tags" /></div>
            <h3>Tags you can trust</h3><p>Nested tags keep things tidy. Rename or merge one and every link moves with it.</p>
          </article>
          <article className="landing-card card-glow relative">
            <div className="landing-card-art landing-card-art-graph"><LandingProductArt kind="graph" /></div>
            <h3>Ideas that connect</h3><p>Every link sits next to the tags it shares, so one reference leads to the next.</p>
          </article>
        </div>
      </section>

      <section id="how" className="landing-sheet landing-how-section card-glow" aria-labelledby="how-title">
        <LandingSteps />
      </section>

      <section id="features" className="landing-section landing-stack" data-stack aria-labelledby="features-title">
        <div className="landing-heading landing-heading-center" data-reveal><h2 id="features-title">Built for a collection <span className="landing-sweep">that keeps growing.</span></h2><p>Hundreds of references stay useful, and nothing gets in the way.</p></div>
        <div className="landing-bento" data-reveal>
          <figure className="landing-bento-hero card-glow">
            <Image src="/product/graph-overview.webp" alt="Pandora's graph: references grouped under tags like motion, components and landing" width={1440} height={961} sizes="(max-width: 900px) 92vw, 580px" />
            <figcaption>Graph and grid views of the same links</figcaption>
          </figure>
          <article className="card-glow landing-tile landing-tile-nest"><p className="landing-tile-big"><span>motion</span>/scroll</p><h3>Nested tags</h3><p>Broad to specific, as deep as you like.</p></article>
          <article className="card-glow landing-tile"><p className="landing-tile-big"><s>animation</s> motion</p><h3>No twin tags</h3><p>The AI reuses your tags before inventing new ones.</p></article>
          <article className="card-glow landing-tile"><p className="landing-tile-query">“that green checkout from last spring”</p><h3>Ask in plain words</h3><p>Turned into tags, sites and dates.</p></article>
          <article className="card-glow landing-tile landing-tile-ai"><LandingMesh /><p className="landing-tile-big">5</p><h3>AI services</h3>
            <ul className="landing-tile-logos" aria-label="Supported AI services">{Object.entries(AI_LOGOS).map(([name, icon]) => <li key={name}><span role="img" aria-label={name} className="landing-mask" style={{ maskImage: `url(${icon})` }} /></li>)}</ul>
          </article>
          <article className="card-glow landing-tile"><p className="landing-tile-big">Auto</p><h3>Fallback</h3><p>When one key hits its limit, the next in your order takes over.</p></article>
          <article className="card-glow landing-tile"><Share2 aria-hidden className="landing-tile-icon" /><h3>Share to Pandora</h3><p>Install it and it joins your phone’s share sheet.</p></article>
          <article className="card-glow landing-tile"><ul className="landing-tile-logos" aria-label="Browsers">{BROWSERS.map(icon => <li key={icon.slug}><svg viewBox="0 0 24 24" role="img" aria-label={icon.title}><path d={icon.path} /></svg></li>)}</ul><h3>Import bookmarks</h3><p>From any browser, or a CSV.</p></article>
          <article className="card-glow landing-tile"><p className="landing-tile-big">.json .csv .md</p><h3>Export anytime</h3><p>Your whole graph, in the format you need.</p></article>
        </div>
      </section>

      <section id="stories" className="landing-sheet landing-stories-section" aria-labelledby="stories-title">
        <div className="landing-heading"><h2 id="stories-title">Made for the <span className="landing-sweep">way you collect</span></h2><p>A few of the ways a graph of references earns its place.</p></div>
        <LandingStories />
      </section>

    </main>

    <footer className="landing-footer">
      <div className="landing-footer-inner">
        <span aria-hidden className="brand-icon landing-footer-mark" />
        <h2 className="landing-footer-title landing-sweep">Start your graph today.</h2>
        <p>Free to start. Bring a key from any of five AI services, or add tags yourself.</p>
        <div className="landing-footer-actions">
          <Button asChild variant="brand" size="brand-lg"><Link href="/signup">Create an account</Link></Button>
          <LandingShare />
          <LandingFeedback />
        </div>
        <nav aria-label="Footer"><a href="#how">How it works</a><a href="#features">Features</a><a href="#stories">Stories</a><Link href="/login">Log in</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav>
        <p className="landing-footer-small">© 2026 Pandora</p>
      </div>
      <LandingBubble />
    </footer>
  </LandingMotion>;
}
