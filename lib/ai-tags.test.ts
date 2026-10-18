import { expect, test } from "vitest";
import { checkApproved, MAX_TAGS, pickBatch, pickPlan, pickTags } from "./ai-tags";

const mine = ["motion", "components/button", "components/card", "dark-mode"];
const ask = (answer: unknown) => pickTags(`\`\`\`json\n${JSON.stringify(answer)}\n\`\`\``, mine);

test("variants map onto existing tags instead of creating near-duplicates (G1)", () => {
  expect(ask({ existing: ["Motion", "Dark Mode", "components/buttons", "made-up"] })).toEqual(["motion", "dark-mode", "components/button"]);
  expect(ask({ new: [{ tag: "darkmode", why_different: "x" }] })).toEqual(["dark-mode"]);
});

test("new tags may sit at any level but need a reason, else fall back to the closest existing tag (G4, G5, D-155)", () => {
  expect(ask({ new: [{ tag: "components/carousel", closest_existing: "components/card", why_different: "slides, not cards" }] })).toEqual(["components/carousel"]);
  expect(ask({ new: [{ tag: "typography/serif", closest_existing: "components/card", why_different: "new area" }] })).toEqual(["typography/serif"]);
  expect(ask({ new: [{ tag: "carousel", closest_existing: "components/card", why_different: "new root" }] })).toEqual(["carousel"]);
  expect(ask({ new: [{ tag: "components/slider", closest_existing: "components/card", why_different: "" }] })).toEqual(["components/card"]);
});

test("a new tag whose name already exists anywhere in the tree becomes that tag", () => {
  expect(ask({ new: [{ tag: "Buttons", why_different: "x" }] })).toEqual(["components/button"]);
  // Proposed under another branch: joins the one shared tag and stays linked to that branch too.
  expect(ask({ new: [{ tag: "motion/cards", why_different: "x" }] })).toEqual(["components/card", "motion"]);
  expect(ask({ new: [{ tag: "visual/animation", why_different: "x" }] })).toEqual(["motion"]);
});

test("synonym branches collapse onto what you already have, even when the AI proposes them as new (G2)", () => {
  expect(ask({ existing: ["animation", "movement"], new: [{ tag: "components/buttons", why_different: "x" }] })).toEqual(["motion", "components/button"]);
  const twins = [{ tag: "components/loader", why_different: "a" }, { tag: "components/spinner", why_different: "b" }];
  expect(ask({ new: twins })).toEqual(["components/loading"]); // one new branch, not two
});

test("at most 2 new tags per link, parents give way to children, never more than MAX_TAGS", () => {
  const fresh = ["a", "b", "c"].map((t) => ({ tag: `components/${t}`, why_different: "r" }));
  expect(ask({ new: fresh })).toEqual(["components/a", "components/b"]);
  expect(ask({ existing: ["motion", "components", "components/button"] })).toEqual(["motion", "components/button"]); // "components" is implied
  const many = ["motion", "layout", "typography", "color", "mobile", "landing", "shader", "pricing", "onboarding", "dashboard", "navigation", "terminal"];
  expect(pickTags(JSON.stringify({ existing: many }), many)).toHaveLength(MAX_TAGS);
});

test("an empty library may start its first roots", () => {
  expect(pickTags(JSON.stringify({ new: [{ tag: "typography", why_different: "first tag" }] }), [])).toEqual(["typography"]);
});

test("malformed answers mean manual tagging", () => {
  expect(pickTags("Sure! Here are some tags: motion", mine)).toBeNull();
  expect(pickTags('{"existing": "motion"}', mine)).toBeNull();
});

test("a batch tags each page, shares new tags across pages and adds at most 3 new ones in total", () => {
  const fresh = (t: string) => ({ tag: `components/${t}`, why_different: "r" });
  const answer = { pages: [
    { i: 0, existing: ["motion"], new: [fresh("marquee"), fresh("globe")] },
    { i: 1, new: [fresh("marquee"), fresh("dock"), fresh("orbit")] },
    { i: 2, existing: ["Animation"] },
  ] };
  expect(pickBatch(JSON.stringify(answer), 4, mine)).toEqual([
    ["motion", "components/marquee", "components/globe"],
    ["components/marquee", "components/dock"], // 3rd new tag of the batch is refused
    ["motion"],
    [], // the AI skipped page 3: saved untagged
  ]);
  expect(pickBatch("nope", 2, mine)).toBeNull();
});

test("a bulk import plans its few new tags once, and batches may use only those", () => {
  const plan = { new: [
    { tag: "components/marquee", closest_existing: "components/card", why_different: "scrolling strip" },
    { tag: "Components/Marquees", why_different: "dup" }, // folds onto the first
    { tag: "backgrounds", why_different: "new root" }, // new top-level tags are allowed when nothing matches
    { tag: "components/globe", why_different: "3d globe" },
  ] };
  const approved = pickPlan(JSON.stringify(plan), mine, 40)!;
  expect(approved).toEqual(["components/marquee", "background", "components/globe"]);
  const batch = { pages: [
    { i: 0, existing: ["motion"], new: [{ tag: "components/marquees", why_different: "x" }] }, // approved, via its plural
    { i: 1, new: [{ tag: "components/orbit", closest_existing: "components/card", why_different: "not planned" }] },
  ] };
  expect(pickBatch(JSON.stringify(batch), 2, mine, approved)).toEqual([["motion", "components/marquee"], ["components/card"]]);
});

test("approved tags coming back from the browser are re-checked", () => {
  expect(checkApproved(["components/marquee", "backgrounds", "motion", "a/b/c/d", 5], mine)).toEqual(["components/marquee", "background"]);
});
