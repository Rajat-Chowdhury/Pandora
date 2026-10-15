import { expect, test } from "vitest";
import { findUrl, normalizeUrl, parseUrl } from "./url";

const norm = (s: string) => normalizeUrl(parseUrl(s)!);

test("parseUrl adds https and rejects junk", () => {
  expect(parseUrl("magicui.design")?.href).toBe("https://magicui.design/");
  expect(parseUrl("  https://ui.aceternity.com/components  ")?.hostname).toBe("ui.aceternity.com");
  for (const bad of ["", "not a url", "javascript:alert(1)", "ftp://x.com/file", "localhost", "file:///etc/passwd"]) {
    expect(parseUrl(bad)).toBeNull();
  }
});

test("normalizeUrl treats the same page as one key", () => {
  expect(norm("https://www.MagicUI.design/docs/")).toBe("magicui.design/docs");
  expect(norm("https://magicui.design/docs?utm_source=x&utm_medium=social")).toBe("magicui.design/docs");
  expect(norm("https://twitter.com/praveenisomer/status/1?s=20&t=abc")).toBe("x.com/praveenisomer/status/1");
  expect(norm("https://x.com/praveenisomer/status/1")).toBe("x.com/praveenisomer/status/1");
});

test("normalizeUrl keeps meaningful params, order-independent", () => {
  expect(norm("https://example.com/s?b=2&a=1")).toBe(norm("https://example.com/s?a=1&b=2"));
  expect(norm("https://youtube.com/watch?v=abc")).toBe("youtube.com/watch?v=abc");
  expect(norm("https://youtube.com/watch?v=abc&t=42")).toBe("youtube.com/watch?t=42&v=abc");
  expect(norm("https://blog.example.com/?s=motion")).toBe("blog.example.com?s=motion");
});

test("findUrl extracts a link from shared text", () => {
  expect(findUrl("ASCII cards https://x.com/p/status/2092 via @someone")).toBe("https://x.com/p/status/2092");
  expect(findUrl("no link here")).toBeNull();
});
