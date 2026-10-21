import { expect, test } from "vitest";
import { BUBBLE_CONTROLS, bubbleResolution } from "./bubble-config";

test("footer uses physical thickness and IOR controls", () => {
  expect(BUBBLE_CONTROLS.uIOR).toBeCloseTo(1.333);
  // Both ends of the drainage profile stay above Newton black film (the profile may run either way).
  expect(Math.min(BUBBLE_CONTROLS.uThicknessMin, BUBBLE_CONTROLS.uThicknessMax)).toBeGreaterThan(15);
});

test("drawing buffers respect the phone/desktop budgets even on high-density screens", () => {
  for (const coarse of [false, true]) for (const [w, h] of [[390, 240], [1440, 480], [3840, 480]]) {
    const size = bubbleResolution(w, h, 3, coarse);
    expect(size.width * size.height).toBeLessThanOrEqual(coarse ? 260_000 : 650_000);
    expect(size.width).toBeGreaterThan(0);
    expect(size.height).toBeGreaterThan(0);
  }
  expect(bubbleResolution(0, 0, 1, false)).toEqual({ width: 1, height: 1 });
});
