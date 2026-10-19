import { expect, test } from "vitest";
import { dropHashtag, hashtagAt, parseAddText, splitKnown } from "./add-text";

test("finds every link in a sentence and keeps the rest as context", () => {
  expect(parseAddText("two scroll effects for the portfolio: https://a.dev/x, magicui.design and (www.b.io/y).")).toEqual({
    urls: ["https://a.dev/x", "https://magicui.design/", "https://www.b.io/y"],
    context: "two scroll effects for the portfolio: and",
    tags: [],
  });
});

test("a bare link has no context; duplicates collapse; plain words aren't links", () => {
  expect(parseAddText("https://x.com/a https://x.com/a")).toEqual({ urls: ["https://x.com/a"], context: "", tags: [] });
  expect(parseAddText("e.g. motion for later, ok")).toEqual({ urls: [], context: "e.g. motion for later, ok", tags: [] });
  expect(parseAddText("lines\nhttps://a.dev\nhttps://b.dev")).toEqual({ urls: ["https://a.dev/", "https://b.dev/"], context: "lines", tags: [] });
});


test("hashtags become explicit nested tags without consuming URL fragments", () => {
  expect(parseAddText("a fluid card https://example.com/#demo #Motion #components/buttons, #motion")).toEqual({
    urls: ["https://example.com/#demo"], context: "a fluid card", tags: ["motion", "components/buttons"],
  });
  expect(parseAddText("#café #dark_mode # #bad//path")).toEqual({ urls: [], context: "# #bad//path", tags: ["cafe", "dark-mode"] });
});

test("links already in the library are caught before anything is sent", () => {
  const library = [{ id: "1", url: "https://magicui.design/", title: "Magic UI" }, { id: "2", url: "https://x.com/a/status/9", title: "Post" }];
  expect(splitKnown(["https://www.magicui.design/?utm_source=x", "https://twitter.com/a/status/9", "https://new.dev/"], library)).toEqual({
    fresh: ["https://new.dev/"],
    known: [library[0], library[1]],
  });
});

test("the #tag at the caret is found while typing, not mid-word or inside a link", () => {
  expect(hashtagAt("magicui.design #mot", 19)).toEqual({ start: 15, query: "mot" });
  expect(hashtagAt("#", 1)).toEqual({ start: 0, query: "" });
  expect(hashtagAt("#motion/scr", 11)).toEqual({ start: 0, query: "motion/scr" });
  expect(hashtagAt("#motion more", 12)).toBeNull(); // caret after a plain word
  expect(hashtagAt("#mot", 2)).toBeNull(); // caret in the middle of the tag
  expect(hashtagAt("https://x.com/a#section", 23)).toBeNull(); // a link's #fragment
});

test("completing a #tag takes it out of the text and keeps the words around it", () => {
  expect(dropHashtag("magicui.design #mot", 15, 19)).toEqual({ text: "magicui.design", caret: 14 });
  expect(dropHashtag("#mot magicui.design", 0, 4)).toEqual({ text: "magicui.design", caret: 0 });
  expect(dropHashtag("nice #mot magicui.design", 5, 9)).toEqual({ text: "nice magicui.design", caret: 5 });
});
