import type { CSSProperties } from "react";
import "./neon-drift.css";

// Neon Drift (DotmSquare1), adapted for Pandora from https://github.com/zzzzshawn/matrix.
// Upstream permits product use; see neon-drift.LICENSE.txt.
export function NeonDrift({ size = 24 }: { size?: number }) {
  return <span aria-hidden="true" data-loader="neon-drift" className="neon-drift" style={{ width: size, height: size, gap: size * 2.75 / 36 }}>
    {Array.from({ length: 25 }, (_, index) => {
      const diagonal = Math.floor(index / 5) + 4 - index % 5;
      return <span key={index} className="neon-drift-dot" style={{ animationDelay: `${(diagonal / 8 * 0.2 + diagonal % 2 * 0.5) * 1500 / 1.1}ms`, "--neon-still": diagonal % 2 === 0 ? 0.88 : 0.14 } as CSSProperties} />;
    })}
  </span>;
}
