import "./breathe.css";

// Pandora's loader and the motion of its brand mark (D-235): six petals breathe open into the flower in public/brand.svg
// and fold back. A CSS recreation of Amicro's "Apple Breathe" (MIT, https://amicro.dev/loaders/apple-breathe).
// The brand gradient (D-235) round the flower, clockwise from the top.
const PETALS = ["var(--color-brand-blue)", "var(--color-brand-sky)", "var(--color-brand-deep)", "var(--color-brand-rust)", "var(--color-brand-orange)", "var(--color-brand-gold)"];

export function Breathe({ size = 48, complete=false }: { size?: number; complete?:boolean }) {
  return <span aria-hidden="true" data-loader="breathe" data-complete={complete || undefined} className="breathe" style={{ width: size, height: size }}>
    {PETALS.map((color, i) => <span key={i} className="breathe-arm" style={{ rotate: `${i * 60}deg` }}>
      <span className="breathe-petal" style={{ background: color }} />
    </span>)}
    {complete && <svg className="breathe-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" /></svg>}
  </span>;
}
