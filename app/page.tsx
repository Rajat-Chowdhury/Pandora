import { LandingProductArt, LandingFeatureGraph } from "@/components/landing-product-art";
import { LandingNavigation } from "@/components/landing-navigation";
import { Button } from "@/components/ui/button";
import { Instrument_Serif, Manrope } from "next/font/google";
import Link from "next/link";
import { siArc, siFirefoxbrowser, siGooglechrome, siSafari } from "simple-icons";
import { Download, Heart, Network, Share2, Sparkles } from "lucide-react";
import { LandingDemo } from "@/components/landing-demo";
import { LandingAurora } from "@/components/landing-aurora";
import { LandingMotion } from "@/components/landing-motion";
import { LandingSteps } from "@/components/landing-steps";
import { LandingStories } from "@/components/landing-stories";
import { toPopular } from "@/lib/popular";
import seed from "@/lib/landing-samples.json";
import { LandingBubble } from "@/components/landing-bubble";
import { LandingMesh } from "@/components/landing-mesh";
import { AiUsageInfo } from "@/components/ai-usage-info";
import { SHARED_DAILY_CALLS } from "@/lib/ai-usage";
import "./landing.css";

const linkedInIcon = <svg aria-hidden="true" viewBox="6 6 13 13" className="size-5" fill="currentColor"><circle cx="8" cy="7.5" r="1.3"/><path d="M7 10h2v7H7zM11 10h2v1c.5-.8 1.2-1.2 2.2-1.2 2 0 2.8 1.3 2.8 3.4V17h-2.2v-3.4c0-1.1-.3-1.8-1.3-1.8s-1.4.7-1.4 1.8V17H11z"/></svg>;
const portfolioIcon = <Heart aria-hidden="true" className="size-5" fill="currentColor" strokeWidth={0} />;

export const metadata = {
  title: "Pandora: save design inspiration and find it again",
  description: "Save the sites and details you love. AI tags them, and a graph or a plain-language search brings them back when the next brief lands.",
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
      <LandingNavigation />
      <div className="landing-header-actions"><Button asChild variant="brand-outline" size="brand"><Link href="/login">Log in</Link></Button><Button asChild variant="brand" size="brand"><Link href="/signup">Get started</Link></Button></div>
    </header>

    <main id="main">
      <section className={`landing-hero ${manrope.variable} ${serif.variable}`} aria-labelledby="hero-title">
        <LandingAurora />
        <div className="landing-hero-copy">
          <h1 id="hero-title">Everything you noticed, <span className="landing-flow">finally in one place.</span></h1>
          <p className="landing-lede">Save the sites and details you notice. AI tags them, and the graph brings them back when the next brief lands.</p>
          <div className="landing-cta"><Button asChild variant="brand" size="brand-lg"><Link href="/signup">Get started</Link></Button><Button asChild variant="brand-outline" size="brand-lg"><Link href="/login">Log in</Link></Button></div>
        </div>
        <LandingDemo items={sample.items} rootColors={sample.rootColors} />
      </section>

      <section className="landing-section landing-stack" aria-labelledby="cards-title">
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

      <section id="features" className="landing-section landing-stack" aria-labelledby="features-title">
        <div className="landing-heading landing-heading-center" data-reveal><h2 id="features-title">Built for a collection <span className="landing-sweep">that keeps growing.</span></h2><p>Hundreds of references stay useful, and nothing gets in the way.</p></div>
        <div className="landing-bento" data-reveal>
          <figure className="landing-bento-hero card-glow">
            <LandingFeatureGraph />
            <figcaption>Explore your references through their connections</figcaption>
          </figure>
          <article className="card-glow landing-tile landing-tile-nest"><p className="landing-tile-big"><span>motion</span>/scroll</p><h3>Nested tags</h3><p>Broad to specific, as deep as you like.</p></article>
          <article className="card-glow landing-tile"><p className="landing-tile-big"><s>animation</s> motion</p><h3>No twin tags</h3><p>The AI reuses your tags before inventing new ones.</p></article>
          <article className="card-glow landing-tile"><p className="landing-tile-query">“A dark mode landing page with gradients and animations”</p><h3>Ask in plain words</h3><p>Turned into tags, sites and dates.</p></article>
          <article className="card-glow landing-tile landing-tile-ai"><LandingMesh /><Sparkles aria-hidden className="landing-tile-icon" /><h3>AI enabled</h3><p>Auto tagging and AI searching.</p>
          </article>
          <article className="card-glow landing-tile landing-tile-utility"><Network aria-hidden className="landing-tile-icon" /><h3>Connected ideas</h3><p>AI connects tags.</p></article>
          <article className="card-glow landing-tile landing-tile-utility"><Share2 aria-hidden className="landing-tile-icon" /><h3>Share to Pandora</h3><p>From your phone.</p></article>
          <article className="card-glow landing-tile landing-tile-utility"><ul className="landing-tile-logos" aria-label="Browsers">{BROWSERS.map(icon => <li key={icon.slug}><svg viewBox="0 0 24 24" role="img" aria-label={icon.title}><path d={icon.path} /></svg></li>)}</ul><h3>Import</h3><p>Browser or CSV.</p></article>
          <article className="card-glow landing-tile landing-tile-utility landing-tile-export"><Download aria-hidden className="landing-tile-icon" /><h3>Export anytime</h3><p>JSON, CSV, MD.</p></article>
        </div>
      </section>

      <section id="ai-usage" className="landing-section landing-stack" aria-labelledby="ai-usage-title">
        <div className="landing-heading landing-heading-center"><h2 id="ai-usage-title">AI included, <span className="landing-sweep">every day.</span></h2><p>{SHARED_DAILY_CALLS} free AI uses daily. No API key needed.</p></div>
        <AiUsageInfo illustrated />
      </section>

      <section id="stories" className="landing-sheet landing-stories-section" aria-labelledby="stories-title">
        <div className="landing-heading landing-heading-center"><h2 id="stories-title">Made for the <span className="landing-sweep">way you collect</span></h2><p>A few of the ways a graph of references earns its place.</p></div>
        <LandingStories />
      </section>

    </main>

    <footer className="landing-footer">
      <div className="landing-footer-inner">
        <span aria-hidden className="brand-icon landing-footer-mark" />
        <h2 className="landing-footer-title landing-sweep">Start your graph today.</h2>
        <p>Free to start. AI tagging is built in, and you can always add your own tags.</p>
        <div className="landing-footer-actions">
          <Button asChild variant="brand" size="brand-lg"><Link href="/signup">Get started</Link></Button>
          <Button asChild variant="brand-outline" size="brand-lg"><Link href="/login">Log in</Link></Button>
        </div>
        <div className="landing-footer-bar">
          <div className="landing-footer-legal">
            <nav aria-label="Footer"><Link href="/privacy">Privacy policy</Link><Link href="/terms">Terms</Link><a href="/sitemap.xml">Sitemap</a></nav>
          </div>
          <p className="landing-footer-small">© 2026 Pandora</p>
          <div className="landing-footer-socials" role="group" aria-label="Find Rajat online">
            <Button asChild variant="brand-outline" size="icon" className="landing-social-link" title="LinkedIn"><a href="https://www.linkedin.com/in/rajat-chowdhury-b75755170/" aria-label="LinkedIn (opens in a new tab)" target="_blank" rel="noopener noreferrer">{linkedInIcon}</a></Button>
            <Button asChild variant="brand-outline" size="icon" className="landing-social-link" title="Portfolio"><a href="https://rajatchowdhury.vercel.app/" aria-label="Portfolio (opens in a new tab)" target="_blank" rel="noopener noreferrer">{portfolioIcon}</a></Button>
          </div>
        </div>
      </div>
      <LandingBubble />
    </footer>
  </LandingMotion>;
}
