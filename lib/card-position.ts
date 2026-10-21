export type Rect = { left: number; top: number; right: number; bottom: number };

/** Prefer a nearby free rectangle; scroll the card only when the available space demands it. */
export function cardPosition(anchor: { x: number; y: number }, width: number, height: number, bounds: Rect, obstacles: Rect[]) {
  width = Math.min(width, bounds.right - bounds.left);
  height = Math.min(height, bounds.bottom - bounds.top);
  let best = { x: bounds.left, y: bounds.top, height, score: Infinity };
  const tops = [bounds.top, ...obstacles.map(r => r.bottom + 12)], bottoms = [bounds.bottom, ...obstacles.map(r => r.top - 12)];
  const heights = [...new Set([height, ...bottoms.flatMap(bottom => tops.map(top => bottom - top))])].filter(h => h >= Math.min(120, height) && h <= height).sort((a, b) => b - a);
  for (const h of heights) {
    const xs = [anchor.x + 14, anchor.x - width - 14, (bounds.left + bounds.right - width) / 2, ...obstacles.flatMap(r => [r.left - width - 12, r.right + 12])];
    const ys = [anchor.y - 20, anchor.y - h - 14, anchor.y + 14, ...obstacles.flatMap(r => [r.top - h - 12, r.bottom + 12])];
    for (const rawX of xs) for (const rawY of ys) {
      const x = Math.max(bounds.left, Math.min(rawX, bounds.right - width)), y = Math.max(bounds.top, Math.min(rawY, bounds.bottom - h));
      const overlap = obstacles.reduce((sum, r) => sum + Math.max(0, Math.min(x + width + 8, r.right) - Math.max(x - 8, r.left)) * Math.max(0, Math.min(y + h + 8, r.bottom) - Math.max(y - 8, r.top)), 0);
      const score = overlap * 10000 + (height - h) * 10 + Math.hypot(x + width / 2 - anchor.x, y + h / 2 - anchor.y);
      if (score < best.score) best = { x, y, height: h, score };
    }
  }
  return { x: Math.round(best.x), y: Math.round(best.y), height: Math.floor(best.height) };
}
