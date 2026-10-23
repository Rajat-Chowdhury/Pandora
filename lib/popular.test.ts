import { expect, test } from "vitest";
import seed from "../supabase/seed/collectui.json";
import { mergePopular, toPopular } from "./popular";

test("approved discoveries precede curated fallback without duplicate URLs", () => {
  const curated = [{ url: "https://www.example.com/a/", title: "Curated", tags: ["motion"] }, { url: "https://example.com/b", title: "B", tags: [] }];
  const published = [{ url: "https://example.com/a", title: "Reviewed", tags: ["components/card"] }];
  expect(mergePopular(curated, published).map(item => item.title)).toEqual(["Reviewed", "B"]);
  expect(mergePopular(curated, [])).toEqual(curated);
});

test("Popular items keep their tags, drop the seed marker and colour each root once", () => {
  const { items, rootColors } = toPopular([
    { url: "https://collectui.com/a", title: "A", note: "found on CollectUI [seed:collectui]", tags: ["motion", "components/button"] },
    { url: "https://collectui.com/b", title: "B", tags: ["components/card"] },
  ]);
  expect(items[0]).toMatchObject({ id: "https://collectui.com/a", host: "collectui.com", thumb: null, note: "found on CollectUI", tags: ["motion", "components/button"] });
  expect(rootColors.map(([r]) => r)).toEqual(["motion", "components"]);
});

test("the shipped CollectUI set converts without errors", () => {
  const { items } = toPopular(seed);
  expect(items.length).toBe(seed.length);
  expect(new Set(items.map((i) => i.id)).size).toBe(items.length); // ids are node ids: must be unique
});

test("Popular retains remote previews without treating video URLs as stored thumbnails", () => {
  const preview = "https://cdn.collectui.com/reference.mp4";
  const { items } = toPopular([{ url: "https://collectui.com/a", title: "A", image: preview, tags: ["motion"] }]);
  expect(items[0]).toMatchObject({ thumb: null, preview });
});
