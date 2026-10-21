import "./breathe.css";

// Pandora's loader and the motion of its brand mark (D-235): six petals breathe open into the flower in public/brand.svg
// and fold back. A CSS recreation of Amicro's "Apple Breathe" (MIT, https://amicro.dev/loaders/apple-breathe).
// The brand gradient (D-235) round the flower, clockwise from the top.
const PETALS = ["var(--workspace-blue)", "var(--workspace-blue-soft)", "var(--workspace-pink)", "var(--workspace-coral)", "var(--workspace-orange)", "var(--workspace-peach)"];

export function Breathe({ size = 48 }: { size?: number }) {
  return <span aria-hidden="true" data-loader="breathe" className="breathe" style={{ width: size, height: size }}>
    {PETALS.map((color, i) => <span key={i} className="breathe-arm" style={{ rotate: `${i * 60}deg` }}>
      <span className="breathe-petal" style={{ background: color }} />
    </span>)}
  </span>;
}
