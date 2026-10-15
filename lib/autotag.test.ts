import { expect, test } from "vitest";
import { suggestTags } from "./autotag";

test("known design sources get their domain tags, subdomains included", () => {
  expect(suggestTags({ host: "magicui.design" }, [])).toEqual(["components/react", "motion"]);
  expect(suggestTags({ host: "www.dribbble.com" }, [])).toEqual(["inspiration/shots"]);
  expect(suggestTags({ host: "gist.github.com" }, [])).toEqual(["code/repos"]);
  expect(suggestTags({ host: "notgithub.com" }, [])).toEqual([]);
});

test("existing tags are suggested when the page talks about them", () => {
  const existing = ["styles/ascii", "motion/scroll-animations", "components/buttons"];
  const s = suggestTags({ host: "x.com", title: "ASCII cards with scroll animation", description: "Animated buttons" }, existing);
  expect(s).toContain("styles/ascii");
  expect(s).toContain("motion/scroll-animations");
  expect(s).toContain("components/buttons");
  expect(s[0]).toBe("social/x");
});

test("short or partial-word leaves do not false-match", () => {
  expect(suggestTags({ host: "a.com", title: "Command palette" }, ["ui/co", "misc/and"])).toEqual([]);
});

test("page keywords become tags, deduped against what is already suggested", () => {
  const s = suggestTags({ host: "magicui.design", keywords: ["Motion", "Bento Grid", "a", "x".repeat(40)] }, []);
  expect(s).toEqual(["components/react", "motion", "bento-grid"]);
});

test("caps the number of suggestions", () => {
  const kws = Array.from({ length: 10 }, (_, i) => `keyword${i}`);
  expect(suggestTags({ host: "a.com", keywords: kws }, [])).toHaveLength(5);
});
