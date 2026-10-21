import { describe, expect, it } from "vitest";
import { cardPosition, type Rect } from "./card-position";

const bounds = { left: 12, top: 12, right: 788, bottom: 588 };
const overlaps = (a: Rect, b: Rect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
describe("graph preview placement", () => {
  it("avoids tabs, profile, dock and toast rectangles at every edge", () => {
    const obstacles = [{ left: 0, top: 0, right: 180, bottom: 80 }, { left: 720, top: 0, right: 800, bottom: 80 }, { left: 100, top: 450, right: 700, bottom: 600 }, { left: 570, top: 350, right: 800, bottom: 430 }];
    for (const anchor of [{ x: 30, y: 20 }, { x: 770, y: 30 }, { x: 400, y: 570 }]) {
      const p = cardPosition(anchor, 288, 330, bounds, obstacles);
      const rect = { left: p.x, top: p.y, right: p.x + 288, bottom: p.y + p.height };
      expect(obstacles.some(o => overlaps(rect, o))).toBe(false);
      expect(rect.left).toBeGreaterThanOrEqual(bounds.left);
      expect(rect.right).toBeLessThanOrEqual(bounds.right);
      expect(rect.bottom).toBeLessThanOrEqual(bounds.bottom);
    }
  });
  it("reduces card height when the dock leaves a short viewport", () => {
    const frame = { left: 12, top: 12, right: 308, bottom: 388 };
    const dock = { left: 0, top: 260, right: 320, bottom: 400 };
    const p = cardPosition({ x: 160, y: 350 }, 284, 340, frame, [dock]);
    expect(p.height).toBeLessThan(250);
    expect(p.y + p.height).toBeLessThan(dock.top);
  });
  it("fits between a top control and a toast, rather than overlapping either", () => {
    const frame = { left: 12, top: 12, right: 316, bottom: 500 };
    const obstacles = [{ left: 220, top: 16, right: 320, bottom: 62 }, { left: 100, top: 304, right: 330, bottom: 394 }];
    const p = cardPosition({ x: 150, y: 280 }, 288, 330, frame, obstacles);
    expect(p.y).toBeGreaterThanOrEqual(74);
    expect(p.y + p.height).toBeLessThanOrEqual(292);
  });
});
