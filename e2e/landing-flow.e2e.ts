import { expect, test } from "@playwright/test";

for (const width of [320, 768, 1440]) test(`five local walkthrough scenes at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const writes: string[] = [], errors: string[] = [];
  page.on("request", request => { if (request.method() === "POST") writes.push(request.url()); });
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await expect(page.locator(".landing-flow-scene")).toHaveCount(5);
  await expect(page.locator(".landing-flow-number")).toHaveCount(0);
  await expect(page.locator(".landing-flow-scene canvas")).toHaveCount(0);
  await expect(page.locator("#how").getByRole("textbox")).toHaveCount(0);

  const save = page.locator("#how-save");
  await save.scrollIntoViewIfNeeded();
  await save.getByLabel("Links, and what they are").fill("A favourite motion study");
  await save.getByRole("button", { name: "Add a tag", exact: true }).click();
  await save.getByRole("combobox", { name: "Add tags", exact: true }).fill("motion/scroll");
  await page.keyboard.press("Enter");
  await save.getByRole("button", { name: "Add", exact: true }).click();
  await expect(save.getByRole("status")).toContainText("Added to this demo");
  await save.screenshot({ path: `test-results/flow-save-${width}.png` });

  const graph = page.locator("#how-tag");
  await graph.scrollIntoViewIfNeeded();
  await expect(graph.locator("canvas").first()).toBeVisible({ timeout: 30000 });
  await expect(graph.locator("[data-node-preview]")).toBeVisible({ timeout: 15000 });
  await expect(graph.locator("[data-node-preview] img[src='/landing-thumbnails/09.jpg']")).toBeVisible();
  const frame = (await graph.boundingBox())!, card = (await graph.locator("[data-node-preview]").boundingBox())!;
  expect(Math.abs(card.x + card.width / 2 - frame.x - frame.width / 2)).toBeLessThan(2);
  await expect.poll(() => graph.evaluate(el => { const frame = el.getBoundingClientRect(), card = el.querySelector("[data-node-preview]")!.getBoundingClientRect(); return Math.abs(card.y + card.height / 2 - frame.y - frame.height / 2); })).toBeLessThan(2);
  await graph.screenshot({ path: `test-results/flow-tag-${width}.png` });

  const find = page.locator("#how-find");
  await find.scrollIntoViewIfNeeded();
  await find.getByRole("searchbox").fill("this-reference-does-not-exist-9283");
  await find.getByRole("button", { name: "Send search query" }).click();
  await expect(find.getByRole("status").first()).toHaveText("0 matching references");
  await find.getByRole("button", { name: "Reset view" }).click();
  await expect(find.getByRole("searchbox")).toHaveValue("");
  await expect(find.getByRole("button", { name: "Filters", exact: true })).toBeDisabled();
  await expect(page.getByRole("dialog", { name: "Filters", exact: true })).toHaveCount(0);
  await find.screenshot({ path: `test-results/flow-find-${width}.png` });

  const popular = page.locator("#how-popular");
  await popular.scrollIntoViewIfNeeded();
  await expect(graph.locator("canvas")).toHaveCount(0);
  await expect(popular.getByRole("radio", { name: "Your tags" })).toBeDisabled();
  await expect(popular.getByRole("radio", { name: "Popular", exact: true })).toBeChecked();
  await expect(popular.locator("canvas")).toHaveCount(0);
  await expect(popular.locator(".landing-popular-mini")).toHaveCount(6);
  await expect(popular.locator("img[src='/landing-thumbnails/12.jpg']")).toBeVisible();
  await popular.getByRole("button", { name: "Add to mine" }).click();
  await expect(popular.getByRole("status")).toContainText("One reference added locally");

  const favourite = page.locator("#how-favourite");
  await favourite.scrollIntoViewIfNeeded();
  const heart = favourite.getByRole("button", { name: /from favourites/ });
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await expect(favourite.locator("img[src='/landing-thumbnails/15.jpg']")).toBeVisible();
  await expect(favourite.locator("img[src='/landing-thumbnails/15.jpg']")).toHaveCSS("opacity", "1");
  await heart.focus();
  await page.keyboard.press("Enter");
  await expect(favourite.getByRole("button", { name: /to favourites/ })).toHaveAttribute("aria-pressed", "false");
  await favourite.screenshot({ path: `test-results/flow-favourite-${width}.png` });
  await save.scrollIntoViewIfNeeded();
  await expect(save.getByLabel("Links, and what they are")).toHaveValue("A favourite motion study");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});
