import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) test(`AI usage cards on the landing page, empty collection and profile at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/tokens", async route => {
    const action = route.request().headers()["next-action"];
    if (!action) return route.continue();
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    if (manifest.node[action]?.exportedName !== "getAiStatus") return route.continue();
    await route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify({ connected: true, status: "ok", shared: { used: 3, limit: 60 }, connections: [] })}\n` });
  });
  await page.goto("/");
  const landing = page.locator("#ai-usage");
  await landing.scrollIntoViewIfNeeded();
  await expect(landing.getByRole("heading", { level: 2 })).toHaveText("AI included, every day.");
  await expect(landing.getByRole("article")).toHaveCount(3);
  await expect(landing).toContainText("60 free AI uses daily");
  await expect(landing).toContainText("Paste up to 10 links");
  await expect(landing.locator(".ai-usage-art .workspace-composer")).toHaveCount(2);
  await expect(landing.locator(".ai-usage-art .reference-card")).toHaveCount(1);
  await expect(landing.locator(".ai-usage-chips li")).toHaveCount(3);
  await expect(landing.locator(".ai-usage-footnote")).toHaveCount(0);
  const tagPreview = landing.locator(".landing-product-tags");
  await expect(tagPreview.locator(".reference-card")).not.toHaveAttribute("aria-label", "Bento by Wednesday Studio");
  const tags = await tagPreview.locator('ul[aria-label="Tags"]').boundingBox();
  const art = await tagPreview.locator("..").boundingBox();
  expect(tags!.y).toBeGreaterThan(art!.y);
  expect(tags!.y + tags!.height).toBeLessThan(art!.y + art!.height);
  const reference = await tagPreview.locator(".reference-card").boundingBox();
  expect(Math.abs(reference!.x + reference!.width / 2 - art!.x - art!.width / 2)).toBeLessThan(1);
  if (width <= 600) expect(art!.y + art!.height - reference!.y - reference!.height).toBeCloseTo(24, 0);
  else expect(art!.y - reference!.y).toBeCloseTo(40, 0);
  expect(reference!.y + reference!.height).toBeLessThan(art!.y + art!.height);
  const earlierArt = page.locator(".landing-card-art").first();
  await expect(earlierArt).toHaveCSS("height", width < 900 ? "320px" : "400px"); // D-362 desktop framing; phones retain compact art.
  await expect.poll(() => landing.locator(".workspace-composer").first().evaluate(element => getComputedStyle(element, "::after").opacity)).toBe("0.55");
  await expect(page.locator("#stories .landing-heading")).toHaveCSS("text-align", "center");
  const cards = landing.locator("[data-card-glow-group] > article");
  await expect(cards.locator(".ai-usage-copy > p")).toHaveCount(3);
  await expect(tagPreview.locator(".reference-card")).toHaveAttribute("aria-label", "Scroll animation by Bogdan • QClay");
  await cards.first().hover();
  await expect(cards.nth(1)).toHaveCSS("--pointer-x", /px/);
  await expect.poll(() => cards.nth(1).evaluate(card => getComputedStyle(card, "::after").opacity)).toBe("0.42");
  await expect(landing).not.toContainText(/Raycast|Gemini 2.5|3 used today/);
  expect(await landing.evaluate(section => [section.previousElementSibling?.id, section.nextElementSibling?.id])).toEqual(["features", "stories"]);
  const first = (await landing.getByRole("article").nth(0).boundingBox())!;
  const second = (await landing.getByRole("article").nth(1).boundingBox())!;
  if (width > 640) expect(Math.abs(first.y - second.y)).toBeLessThan(1);
  else expect(second.y).toBeGreaterThan(first.y + first.height);
  await expect(landing.locator("details")).toHaveCount(0);
  await expect(landing).toContainText("One repair retry for unreadable tags is included");
  await expect(landing).toContainText("A completed AI search");
  const ownAi = landing.locator(".ai-usage-chips li").last();
  await expect(ownAi).toHaveText("Your own AI service");
  await ownAi.hover();
  await expect.poll(() => ownAi.evaluate(element => getComputedStyle(element, "::after").opacity)).toBe("0.65");
  expect(await landing.locator(".ai-usage-art").evaluateAll(previews => previews.every(preview => !!preview.querySelector("[inert]")))).toBe(true);
  await landing.screenshot({ path: `test-results/landing-ai-usage-${width}.png` });
  await page.locator(".landing-cards").screenshot({ path: `test-results/landing-product-cards-${width}.png` });

  await page.goto("/tokens#workspace");
  const workspace = page.getByRole("region", { name: "Workspace preview", exact: true });
  const empty = workspace.getByRole("region", { name: "Graph canvas", exact: true });
  await expect(empty.getByRole("heading", { name: "What inspired you?", exact: true })).toBeInViewport();
  await expect(empty.getByRole("heading", { name: "AI is included · 60 free uses daily.", exact: true })).toBeVisible();
  await expect(empty.locator("[data-ai-usage-info] article")).toHaveCount(3);
  const compactGuide = empty.locator("[data-ai-usage-info][data-compact]");
  await expect(compactGuide.locator("img, canvas")).toHaveCount(0);
  await expect(compactGuide.getByText("Add up to 10 links together for 1 use.", { exact: true })).toBeVisible();
  for (const card of await compactGuide.getByRole("article").all()) {
    await expect(card).toHaveCSS("text-align", "left");
    await expect(card).toHaveCSS("backdrop-filter", "blur(20px) saturate(1.1)");
    await expect(card.locator(":scope > svg")).toHaveCSS("width", "20px");
    expect((await card.boundingBox())!.height).toBeLessThan(180);
  }
  await expect(compactGuide.locator("article").first().locator(":scope > svg")).toHaveClass(/lucide-plus/);
  expect(new Set(await compactGuide.locator("article > svg").evaluateAll(icons => icons.map(icon => getComputedStyle(icon).color))).size).toBe(1);
  await expect(compactGuide.getByText("Doesn’t use your AI allowance", { exact: true })).toBeVisible();
  await expect(compactGuide.locator("li.glow-ring")).toHaveCount(3);
  for (const chip of await compactGuide.locator("li.glow-ring").all()) await expect(chip).toHaveCSS("backdrop-filter", "blur(20px) saturate(1.1)");
  await expect(empty.locator("details, summary")).toHaveCount(0);
  await compactGuide.locator("li.glow-ring").last().scrollIntoViewIfNeeded();
  if (width < 640) expect(await empty.evaluate(section => section.scrollTop)).toBeGreaterThan(0);
  const input = empty.getByLabel("Links, and what they are", { exact: true });
  await input.scrollIntoViewIfNeeded();
  await input.fill("A reference for later");
  const header = (await workspace.locator("header").boundingBox())!;
  expect((await input.boundingBox())!.y).toBeGreaterThan(header.y + header.height);
  await expect(input).toHaveValue("A reference for later");
  await expect(input).toBeFocused();
  await workspace.screenshot({ path: `test-results/empty-ai-usage-${width}.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  const profile = workspace.getByRole("button", { name: "Open profile menu", exact: true });
  await profile.click();
  const usageMenuItem = page.getByRole("menuitem", { name: "Learn how AI works on Pandora", exact: true });
  await expect(page.getByText("How usage works", { exact: true })).toHaveCount(0);
  await expect(usageMenuItem).toHaveCSS("border-bottom-width", "0px");
  expect(await usageMenuItem.evaluate(item => item.closest('[role="group"]')?.nextElementSibling?.getAttribute("role"))).toBe("separator");
  await usageMenuItem.click();
  const dialog = page.getByRole("dialog", { name: "Pandora AI usage", exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("meter", { name: "AI uses remaining", exact: true })).toHaveAttribute("aria-valuenow", "57");
  await expect(dialog.getByText("57 of 60 uses left today", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("article")).toHaveCount(3);
  await expect(dialog.locator("[data-ai-usage-info][data-illustrated]")).toBeVisible();
  await expect(dialog.locator(".ai-usage-art .workspace-composer")).toHaveCount(2);
  for (const copy of await dialog.locator(".ai-usage-copy").all()) await expect(copy).toHaveCSS("padding-top", "16px");
  await expect(dialog.locator(".ai-usage-art .reference-card")).toHaveCount(1);
  await expect(dialog).toContainText("Each Add counts as one use");
  await expect(dialog).toContainText("Manual tags & browsing");
  for (const art of await dialog.locator(".ai-usage-art").all()) expect((await art.boundingBox())!.height).toBe(320);
  await expect(dialog.locator('.ai-usage-art [data-card-image] [data-favorite-toggle]')).toHaveCount(1);
  await expect(dialog.locator('.ai-usage-art [data-card-heading] button[aria-label^="Options for"]')).toHaveCount(1);
  const moreInfo = dialog.locator("details");
  const scrollArea = dialog.getByRole("region", { name: "AI usage information", exact: true });
  const headerBefore = (await dialog.locator('[data-slot="dialog-header"]').boundingBox())!;
  const pageScrollBefore = await page.evaluate(() => scrollY);
  await expect(moreInfo).not.toHaveAttribute("open");
  await expect(moreInfo).toHaveCSS("border-top-width", "0px");
  await moreInfo.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(moreInfo).toHaveAttribute("open");
  await expect(moreInfo).toContainText("Failed attempts don’t spend your allowance");
  await expect(moreInfo).toContainText("included in the original use");
  await expect(moreInfo).toContainText("Only the AI you select in Settings runs");
  await expect.poll(() => moreInfo.evaluate(element => { const body = element.closest("[data-popup-body]")!; const desired = body.scrollTop + element.getBoundingClientRect().top - body.getBoundingClientRect().top - parseFloat(getComputedStyle(body).paddingTop); return Math.abs(body.scrollTop - Math.min(Math.max(0, desired), body.scrollHeight - body.clientHeight)); })).toBeLessThan(2);
  await moreInfo.locator("dd").last().scrollIntoViewIfNeeded();
  expect(await scrollArea.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  expect(await dialog.evaluate(element => element.scrollTop)).toBe(0);
  expect(await page.evaluate(() => scrollY)).toBe(pageScrollBefore);
  expect((await dialog.locator('[data-slot="dialog-header"]').boundingBox())!.y).toBeCloseTo(headerBefore.y, 0);
  await expect(dialog.getByRole("heading", { name: "Pandora AI usage", exact: true })).toBeInViewport();
  await expect(dialog.getByRole("button", { name: "Close", exact: true })).toBeInViewport();
  await expect(scrollArea).toHaveCSS("mask-image", /linear-gradient/);
  await dialog.screenshot({ path: `test-results/usage-fixed-header-${width}.png` });
  await page.keyboard.press("Enter");
  await expect(moreInfo).not.toHaveAttribute("open");
  await dialog.screenshot({ path: `test-results/dialog-ai-usage-${width}.png` });
  await page.keyboard.press("Escape");
  await expect(profile).toBeFocused();
  await profile.press("Enter");
  await page.getByRole("menuitem", { name: "Learn how AI works on Pandora", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Close", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(profile).toBeFocused();
  await workspace.getByRole("radio", { name: "Popular", exact: true }).click();
  await expect(workspace.locator("[data-ai-usage-info]")).toHaveCount(0);
});

for (const width of [320, 390, 600, 768, 1280]) test(`restored feature bento at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const bento = page.locator(".landing-bento");
  await bento.locator(".landing-bento-hero").scrollIntoViewIfNeeded();
  await expect(bento.locator("[data-scroll-through]")).toHaveCSS("opacity", "1", { timeout: 10000 });
  await expect(bento.locator(":scope > *")).toHaveCount(8);
  await expect(bento.getByText("The AI reuses your tags before inventing new ones.", { exact: true })).toBeVisible();
  const columns = await bento.evaluate(grid => getComputedStyle(grid).gridTemplateColumns.split(" ").length);
  expect(columns).toBe(width <= 1100 ? 2 : 6);
  for (const title of ["Nested tags", "No twin tags", "Ask in plain words", "AI enabled", "Share to Pandora", "Export anytime"]) await expect(bento.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Import", exact: true })).toHaveCount(0);
  await expect(page.getByText("import from any browser", { exact: true })).toHaveCount(0);
  const icons = bento.locator(".landing-tile-icon, .landing-tile-logos svg");
  for (const icon of await icons.all()) {
    await expect(icon).toHaveCSS("height", "24px");
    await expect(icon).toHaveCSS("width", "24px");
  }
  const connectedTile = bento.locator("article").filter({ has: page.getByRole("heading", { name: "Connected ideas", exact: true }) });
  await expect(connectedTile.locator(".lucide-network")).toBeVisible();
  await expect(connectedTile.getByText("Auto", { exact: true })).toHaveCount(0);
  const exportTile = bento.locator(".landing-tile-export");
  await expect(exportTile.locator(".lucide-download")).toBeVisible();
  const utilityTitles = bento.locator(".landing-tile-utility h3");
  const titleOffsets = [];
  for (const title of await utilityTitles.all()) {
    await expect(title).toHaveCSS("font-size", "17px");
    titleOffsets.push(await title.evaluate(heading => heading.getBoundingClientRect().top - heading.parentElement!.getBoundingClientRect().top));
  }
  if (width > 600) expect(Math.max(...titleOffsets) - Math.min(...titleOffsets)).toBeLessThan(1);
  else {
    const bounds = async (title: string) => (await bento.locator("article").filter({ has: page.getByRole("heading", { name: title, exact: true }) }).boundingBox())!;
    for (const [left, right] of [["No twin tags", "AI enabled"], ["Connected ideas", "Share to Pandora"]]) {
      const a = await bounds(left), b = await bounds(right);
      expect(a.y).toBeCloseTo(b.y, 0);
      expect(b.x).toBeGreaterThan(a.x + a.width);
    }
    expect((await bounds("Export anytime")).width).toBeCloseTo((await bento.boundingBox())!.width, 0);
  }
  for (const description of await bento.locator(".landing-tile-utility > p:not([class])").all()) {
    expect(await description.evaluate(text => {
      const style = getComputedStyle(text);
      const card = text.parentElement!;
      const bottomGap = card.getBoundingClientRect().bottom - text.getBoundingClientRect().bottom;
      return text.getBoundingClientRect().height <= parseFloat(style.lineHeight) * (innerWidth <= 600 ? 3 : 1) + 1
        && text.scrollWidth <= text.clientWidth
        && Math.abs(bottomGap - parseFloat(getComputedStyle(card).paddingBottom) - 1) < 1;
    })).toBe(true);
  }
  for (const tile of await bento.locator("article").all()) {
    expect(await tile.evaluate(card => card.scrollHeight <= card.clientHeight)).toBe(true);
  }
  await bento.screenshot({ path: `test-results/bento-restored-${width}.png` });
});

test("illustrated AI usage preserves the following Stories scroll position", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.locator("#ai-usage").scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const stories = document.querySelector<HTMLElement>("#stories")!;
    const anchor = stories.parentElement!.classList.contains("pin-spacer") ? stories.parentElement! : stories;
    scrollTo({ top: anchor.getBoundingClientRect().top + scrollY - document.querySelector(".landing-header")!.getBoundingClientRect().height - 24, behavior: "instant" });
  });
  await expect.poll(() => page.locator("#stories").evaluate(stories => {
    return Math.round(stories.getBoundingClientRect().top - document.querySelector(".landing-header")!.getBoundingClientRect().bottom);
  })).toBe(24);
});
