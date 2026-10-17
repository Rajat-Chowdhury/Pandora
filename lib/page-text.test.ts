import { expect, test } from "vitest";
import { pageScrub } from "./page-text";

test("headings first, then main text; menus, scripts and styles dropped; entities decoded", () => {
  const html = `<html><head><style>.a{}</style><script>track()</script></head><body>
    <nav><a href="/">Home</a><a href="/pricing">Pricing</a></nav>
    <main><h1>Animated &amp; accessible marquee</h1><p>A scrolling   <b>marquee</b> component.</p><h2>Install</h2><!-- hidden --></main>
    <footer>© 2026 Legal</footer></body></html>`;
  expect(pageScrub(html)).toBe("Animated & accessible marquee · Install\nAnimated & accessible marquee A scrolling marquee component. Install");
});

test("falls back to the body without <main>, and caps the length", () => {
  const html = `<body><p>${"word ".repeat(1000)}</p></body>`;
  const out = pageScrub(html, 100);
  expect(out.length).toBeLessThanOrEqual(100);
  expect(out.startsWith("word word")).toBe(true);
});
