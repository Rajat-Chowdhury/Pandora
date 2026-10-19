import { expect, test } from "vitest";
import { cleanInterests } from "./interests";

test("keeps known interests once and drops the rest", () => {
  expect(cleanInterests(["motion", "motion", "evil/../x", 3, "3d"])).toEqual(["motion", "3d"]);
  expect(cleanInterests("motion")).toEqual([]);
});
