import { expect, test } from "vitest";
import { isSiteIndex, pageLinks, pickComponents, siteCandidates, sitemapUrls } from "./site-links";

const base = new URL("https://magicui.design/");

test("only shallow pages are treated as possible libraries", () => {
  expect(isSiteIndex(new URL("https://magicui.design"))).toBe(true);
  expect(isSiteIndex(new URL("https://ui.aceternity.com/components"))).toBe(true);
  expect(isSiteIndex(new URL("https://x.com/someone/status/123"))).toBe(false);
});

test("candidates are same-site pages, no assets, queries, hashes or duplicates", () => {
  const html = `<a href="/docs/components/marquee">M</a><a class="x" href='https://www.magicui.design/docs/components/globe?ref=1#top'>G</a>
    <a href="/docs/components/marquee/">dup</a><a href="https://github.com/magicui">gh</a><a href="/og.png">img</a><a href="/">home</a><a href="mailto:a@b.c">m</a>`;
  expect(siteCandidates(base, pageLinks(html))).toEqual(["https://magicui.design/docs/components/marquee", "https://www.magicui.design/docs/components/globe"]);
});

test("a pasted section keeps the pages under it", () => {
  const section = new URL("https://ui.aceternity.com/components");
  const hrefs = ["/components/3d-card", "/components/bento-grid", "/blog/launch", "/pricing"];
  expect(siteCandidates(section, hrefs)).toEqual(["https://ui.aceternity.com/components/3d-card", "https://ui.aceternity.com/components/bento-grid"]);
});

test("sitemaps give their locations", () => {
  expect(sitemapUrls("<urlset><url><loc> https://a.dev/x?a=1&amp;b=2 </loc></url><url><loc>https://a.dev/y</loc></url></urlset>")).toEqual(["https://a.dev/x?a=1&b=2", "https://a.dev/y"]);
});

test("the AI can only pick pages that exist", () => {
  const candidates = ["https://magicui.design/docs/components/marquee", "https://magicui.design/docs/components/globe", "https://magicui.design/pricing"];
  expect(pickComponents('```json\n{"components": ["/docs/components/globe", "https://magicui.design/docs/components/marquee/", "/made-up"]}\n```', candidates)).toEqual([
    "https://magicui.design/docs/components/globe",
    "https://magicui.design/docs/components/marquee",
  ]);
  expect(pickComponents("not json", candidates)).toBeNull();
});
