import { expect, test } from "vitest";
import { parseAddText, splitKnown } from "./add-text";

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
