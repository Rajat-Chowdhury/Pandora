import { expect, it } from "vitest";
import { constrainGraphCenter, constrainGraphDrag } from "./graph-camera";

it("centres small graphs, clamps empty-space pans and allows travel through enlarged graphs", () => {
  const bounds = { x: [-100, 100], y: [-200, 200] };
  expect(constrainGraphCenter({ x: 999, y: -999 }, bounds, 600, 500, 1, [])).toEqual({ x: 0, y: 0 });
  expect(constrainGraphCenter({ x: 999, y: -999 }, bounds, 600, 500, 5, [])).toEqual({ x: 40, y: -150 });
  expect(constrainGraphCenter({ x: -999, y: 999 }, bounds, 600, 500, 5, [])).toEqual({ x: -40, y: 150 });
  expect(constrainGraphCenter({ x: 12, y: -40 }, bounds, 600, 500, 5, [])).toEqual({ x: 12, y: -40 });
  expect(constrainGraphCenter({ x: 999, y: 999 }, { x: [20, 20], y: [10, 10] }, 600, 500, 12, [{ x: 20, y: 10 }])).toEqual({ x: 20, y: 10 });
});

it("keeps a node visible when zooming or panning into a gap between clusters", () => {
  const bounds = { x: [-100, 100], y: [-100, 100] }, points = [{ x: -100, y: -100 }, { x: 100, y: 100 }];
  const center = constrainGraphCenter({ x: -70, y: 70 }, bounds, 100, 100, 1, points);
  expect(points.some(p => Math.abs(center.x - p.x) <= 25 && Math.abs(center.y - p.y) <= 25)).toBe(true);
  expect(constrainGraphCenter(center, bounds, 100, 100, 1, points)).toEqual(center);
});
it("keeps dragged nodes inside frame/dock clearance, including narrow viewports", () => {
  const bounds = { left: 80, top: 120, right: 720, bottom: 600 };
  expect(constrainGraphDrag({ x: -50, y: 900 }, bounds)).toEqual({ x: 80, y: 600 });
  expect(constrainGraphDrag({ x: 900, y: 0 }, bounds)).toEqual({ x: 720, y: 120 });
  expect(constrainGraphDrag({ x: 200, y: 400 }, bounds)).toEqual({ x: 200, y: 400 });
  expect(constrainGraphDrag({ x: 999, y: 999 }, { left: 200, right: 100, top: 250, bottom: 150 })).toEqual({ x: 150, y: 200 });
});
