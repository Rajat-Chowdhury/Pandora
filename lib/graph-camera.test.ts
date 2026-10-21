import { expect, it } from "vitest";
import { constrainGraphCenter } from "./graph-camera";

it("centres small graphs, clamps empty-space pans and allows travel through enlarged graphs", () => {
  const bounds = { x: [-100, 100], y: [-200, 200] };
  expect(constrainGraphCenter({ x: 999, y: -999 }, bounds, 600, 500, 1)).toEqual({ x: 0, y: 0 });
  expect(constrainGraphCenter({ x: 999, y: -999 }, bounds, 600, 500, 5)).toEqual({ x: 40, y: -150 });
  expect(constrainGraphCenter({ x: -999, y: 999 }, bounds, 600, 500, 5)).toEqual({ x: -40, y: 150 });
  expect(constrainGraphCenter({ x: 12, y: -40 }, bounds, 600, 500, 5)).toEqual({ x: 12, y: -40 });
  expect(constrainGraphCenter({ x: 999, y: 999 }, { x: [20, 20], y: [10, 10] }, 600, 500, 12)).toEqual({ x: 20, y: 10 });
});
