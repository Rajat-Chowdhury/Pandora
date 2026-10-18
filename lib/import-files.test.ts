import { expect, test } from "vitest";
import { parseBookmarksHtml, parseCsv, parseImportFile } from "./import-files";

const bookmarks = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<DL><p>
  <DT><H3 PERSONAL_TOOLBAR_FOLDER="true">Bookmarks bar</H3>
  <DL><p>
    <DT><H3>Design</H3>
    <DL><p>
      <DT><H3>Motion &amp; Scroll</H3>
      <DL><p>
        <DT><A HREF="https://magicui.design/" ADD_DATE="1">Magic UI</A>
      </DL><p>
      <DT><A HREF="https://ui.aceternity.com/?a=1&amp;b=2">Aceternity</A>
    </DL><p>
    <DT><A HREF="javascript:void(0)">Bookmarklet</A>
    <DT><A HREF="https://x.com/a">Loose</A>
  </DL><p>
</DL><p>`;

test("bookmark folders become nested tags; browser root folders and non-web links are skipped", () => {
  expect(parseBookmarksHtml(bookmarks)).toEqual([
    { url: "https://magicui.design/", title: "Magic UI", tags: ["design/motion-scroll"] },
    { url: "https://ui.aceternity.com/?a=1&b=2", title: "Aceternity", tags: ["design"] },
    { url: "https://x.com/a", title: "Loose", tags: [] },
  ]);
});

test("CSV reads url, title and tags columns, with quotes", () => {
  const csv = 'Title,URL,Tags\n"Cards, glassy",https://a.dev/x,motion;components/card\nNo link,not a url,x\n,b.dev,';
  expect(parseCsv(csv)).toEqual([
    { url: "https://a.dev/x", title: "Cards, glassy", tags: ["motion", "components/card"] },
    { url: "https://b.dev/", title: undefined, tags: [] },
  ]);
});

test("CSV without a header takes every link; duplicates in a file collapse", () => {
  expect(parseImportFile("links.csv", "https://a.dev,https://b.dev\nhttps://a.dev")).toEqual([
    { url: "https://a.dev/", tags: [] },
    { url: "https://b.dev/", tags: [] },
  ]);
});
