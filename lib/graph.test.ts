import { expect, test } from "vitest";
import { buildGraph, didYouMean, neighbours, queryConcepts, searchItems, tagNodeId, type GraphItem } from "./graph";

const roots = new Map([["motion", "oklch(0.74 0.14 25)"], ["components", "oklch(0.74 0.14 210)"]]);
const item = (id: string, tags: string[], title = id): GraphItem => ({ id, title, url: `https://x.dev/${id}`, host: "x.dev", thumb: null, tags });
const items = [item("a", ["motion/scroll", "components/card"], "Scroll slider"), item("b", ["motion/scroll"], "Peak scroll"), item("c", [], "Loose link")];

test("builds the tag tree, membership links and item colours", () => {
  const { nodes, links } = buildGraph(items, roots);
  const ids = nodes.map((n) => n.id);
  expect(ids).toEqual(expect.arrayContaining([tagNodeId("motion"), tagNodeId("motion/scroll"), tagNodeId("components"), tagNodeId("components/card")]));
  expect(links).toContainEqual({ source: tagNodeId("motion"), target: tagNodeId("motion/scroll"), kind: "tree" });
  expect(links.filter((l) => l.kind === "tag")).toHaveLength(3);
  expect(nodes.find((n) => n.id === "a")!.color).toBe("oklch(0.68 0.14 25)"); // primary tag is a depth-1 child of motion
  expect(nodes.find((n) => n.id === "c")!.color).toBe("rgb(247 244 237 / 0.4)"); // untagged = muted
});

test("tags off and orphans off behave like Obsidian's toggles", () => {
  const noTags = buildGraph(items, roots, [{ source: "a", target: "b" }], { showTags: false });
  expect(noTags.nodes.every((n) => n.kind === "item")).toBe(true);
  expect(noTags.links).toEqual([{ source: "a", target: "b", kind: "manual" }]);

  const noOrphans = buildGraph(items, roots, [], { showOrphans: false });
  expect(noOrphans.nodes.map((n) => n.id)).not.toContain("c");
});

test("manual links to unknown nodes are ignored", () => {
  expect(buildGraph(items, roots, [{ source: "a", target: "zzz" }]).links.some((l) => l.kind === "manual")).toBe(false);
});

test("neighbours works on raw ids and on force-graph's resolved node objects", () => {
  const map = neighbours([{ source: "a", target: "b" }, { source: { id: "b" }, target: { id: "c" } }]);
  expect([...map.get("b")!]).toEqual(["a", "c"]);
});

test("search is fuzzy across title and tags, and empty means no filter", () => {
  expect(searchItems(items, "")).toBeNull();
  expect([...searchItems(items, "scrol")!].sort()).toEqual(["a", "b"]);
  expect([...searchItems(items, "components/card")!]).toEqual(["a"]);
  const noisy = [...items, { ...item("d", [], "Pricing plans"), note: "found on CollectUI [seed:collectui]" }];
  expect(searchItems(noisy, "scroll")!.has("d")).toBe(false); // near-miss words in notes don't count
});

test("a whole sentence works: stop words dropped, each word fuzzy, synonyms expanded, best matches win", () => {
  const lib = [
    item("ascii", ["motion/text-effect", "components/card"], "ASCII card background"),
    item("cardOnly", ["components/card"], "Pricing card"),
    item("other", ["typography"], "Serif specimen"),
  ];
  const found = searchItems(lib, "a card with a ascii bg with movement")!;
  expect(found.has("ascii")).toBe(true); // card + ascii + bg→background + movement→motion
  expect(found.has("other")).toBe(false);
  expect(found.has("cardOnly")).toBe(false); // 1 of 4 words is under half of the best match
  expect(searchItems(lib, "a the with")).toBeNull(); // nothing meaningful = no filter
  expect(searchItems(lib, "zzzz qqqq")!.size).toBe(0);
});

test("no results suggests the closest words that do find something", () => {
  expect(didYouMean(items, "sliider scrolll")).toBe("slider scroll");
  expect(didYouMean(items, "zzzz")).toBeNull();
});

test("phrases that are tags count as one concept, and a link must match every concept", () => {
  const lib = [
    item("darkDash", ["pages/dashboard", "visual/dark-mode"], "AI agent dashboard"),
    item("landing", ["pages/landing"], "Landing page by James"),
    item("blend", ["visual/3d"], "You can use css mix-blend-mode to make knockout text"),
    item("darkLanding", ["pages/landing", "visual/dark-mode"], "Night launch site"),
  ];
  expect(queryConcepts(["dark", "mode", "landing", "pages"], ["pages", "landing", "visual", "dark-mode"])).toEqual(["dark-mode", "landing-pages"]);
  expect([...searchItems(lib, "dark mode landing pages")!]).toEqual(["darkLanding"]);
  expect([...searchItems(lib.slice(0, 3), "dark mode landing pages")!]).toEqual([]); // nothing is both: say so, don't light either half
  expect([...searchItems(lib, "landing pages")!].sort()).toEqual(["darkLanding", "landing"]);
  expect([...searchItems(lib, "nice landing pages")!].sort()).toEqual(["darkLanding", "landing"]); // unknown words don't veto
  expect([...searchItems(lib, "dashboard knockout")!]).toEqual(["darkDash"]); // "knockout" is only on another link: a describing word can't empty what the tags agree on
});

test("search reads what a link looks like and its colours (D-415)", () => {
  const library = [
    { ...item("mesh", ["pages/landing"], "Launch site"), visual: "Dark hero with a soft mesh gradient" , colors: ["#1450f0"] },
    { ...item("plain", ["pages/landing"], "Another launch"), colors: ["#f07858"] },
    { ...item("old", ["pages/landing"], "Older save"), thumb: "u/old-1450f0-f7f4ed.webp" },
  ];
  expect([...searchItems(library, "landing page with beautiful blue mesh gradient")!]).toEqual(["mesh"]);
  expect([...searchItems(library, "blue landing")!].sort()).toEqual(["mesh", "old"]);
  expect([...searchItems(library, "coral")!]).toEqual(["plain"]);
});
