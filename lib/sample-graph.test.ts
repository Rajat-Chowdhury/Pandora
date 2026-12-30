import { expect, test } from "vitest";
import seed from "../db/seed/collectui.json";
import { sampleGraph } from "./sample-graph";

test("sample items keep their tags, drop the seed marker and colour each root once", () => {
  const { items, rootColors } = sampleGraph([
    { url: "https://collectui.com/a", title: "A", note: "found on CollectUI [seed:collectui]", tags: ["motion", "components/button"] },
    { url: "https://collectui.com/b", title: "B", tags: ["components/card"] },
  ]);
  expect(items[0]).toMatchObject({ id: "https://collectui.com/a", host: "collectui.com", thumb: null, note: "found on CollectUI", tags: ["motion", "components/button"] });
  expect(rootColors.map(([r]) => r)).toEqual(["motion", "components"]);
});

test("the shipped CollectUI set converts without errors", () => {
  const { items } = sampleGraph(seed);
  expect(items.length).toBe(seed.length);
  expect(new Set(items.map((i) => i.id)).size).toBe(items.length); // ids are node ids: must be unique
});

test("samples retain remote previews without treating video URLs as stored thumbnails", () => {
  const preview = "https://cdn.collectui.com/reference.mp4";
  const { items } = sampleGraph([{ url: "https://collectui.com/a", title: "A", image: preview, tags: ["motion"] }]);
  expect(items[0]).toMatchObject({ thumb: null, preview });
});
