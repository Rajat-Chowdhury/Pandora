import { expect, test } from "vitest";
import { pickTags } from "./ai-tags";

const mine = ["motion", "components/button", "components/card", "dark-mode"];
const ask = (answer: unknown) => pickTags(`\`\`\`json\n${JSON.stringify(answer)}\n\`\`\``, mine);

test("variants map onto existing tags instead of creating near-duplicates (G1)", () => {
  expect(ask({ existing: ["Motion", "Dark Mode", "components/buttons", "made-up"] })).toEqual(["motion", "dark-mode", "components/button"]);
  expect(ask({ new: [{ tag: "darkmode", why_different: "x" }] })).toEqual(["dark-mode"]);
});

test("new tags need a reason and an existing root, else fall back to the closest existing tag (G4, G5)", () => {
  expect(ask({ new: [{ tag: "components/carousel", closest_existing: "components/card", why_different: "slides, not cards" }] })).toEqual(["components/carousel"]);
  expect(ask({ new: [{ tag: "carousel", closest_existing: "components/card", why_different: "new root" }] })).toEqual(["components/card"]);
  expect(ask({ new: [{ tag: "components/slider", closest_existing: "components/card", why_different: "" }] })).toEqual(["components/card"]);
});

test("synonym branches collapse onto what you already have, even when the AI proposes them as new (G2)", () => {
  expect(ask({ existing: ["animation", "movement"], new: [{ tag: "components/buttons", why_different: "x" }] })).toEqual(["motion", "components/button"]);
  const twins = [{ tag: "components/loader", why_different: "a" }, { tag: "components/spinner", why_different: "b" }];
  expect(ask({ new: twins })).toEqual(["components/loading"]); // one new branch, not two
});

test("at most 2 new tags and 5 in total", () => {
  const fresh = ["a", "b", "c"].map((t) => ({ tag: `components/${t}`, why_different: "r" }));
  expect(ask({ new: fresh })).toEqual(["components/a", "components/b"]);
  expect(ask({ existing: mine, new: fresh })).toHaveLength(5);
});

test("an empty library may start its first roots", () => {
  expect(pickTags(JSON.stringify({ new: [{ tag: "typography", why_different: "first tag" }] }), [])).toEqual(["typography"]);
});

test("malformed answers mean manual tagging", () => {
  expect(pickTags("Sure! Here are some tags: motion", mine)).toBeNull();
  expect(pickTags('{"existing": "motion"}', mine)).toBeNull();
});
