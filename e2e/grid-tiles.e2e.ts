import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page) => {
  await page.goto("/tokens/workspace?sample=1&layout=grid");
  const tile = page.getByRole("list", { name: "Saved links", exact: true }).locator(":scope > li").nth(1);
  await expect(tile).toBeVisible();
  const opacity = (selector: string) => () => tile.locator(selector).evaluate(el => Number(getComputedStyle(el).opacity));
  return { tile, menu: opacity("[data-tile-menu]"), heart: opacity("[data-card-favorite]"), background: () => tile.locator(".reference-tile").evaluate(el => getComputedStyle(el).backgroundColor) };
};

test("grid cards have no button or background until hovered or focused (D-442)", async ({ page }) => {
  const { tile, menu, heart, background } = await open(page);
  await page.mouse.move(0, 0);
  await expect.poll(menu).toBe(0);
  await expect.poll(background).toBe("rgba(0, 0, 0, 0)");
  await expect(tile.getByText("Open", { exact: true })).toHaveCount(0);
  await tile.hover();
  await expect.poll(background).not.toBe("rgba(0, 0, 0, 0)");
  await expect.poll(menu).toBe(1);
  await expect.poll(heart).toBe(1);
  await page.mouse.move(0, 0);
  await expect.poll(menu).toBe(0);
  const link = tile.getByRole("link", { name: /^Open / });
  await expect(link).toHaveAttribute("href", /^https?:/);
  await link.focus();
  await expect.poll(menu).toBe(1);
  // The whole card is the link, but the controls on it stay their own.
  const box = (await tile.boundingBox())!;
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("a")?.target, [box.x + box.width / 2, box.y + 60])).toBe("_blank");
  await tile.getByRole("button", { name: /^Options for/ }).press("Enter");
  await page.getByRole("menuitem", { name: "Edit", exact: true }).press("Enter");
  await expect(tile.locator("[data-card-editing]")).toBeVisible();
  expect((await tile.boundingBox())!.height).toBeCloseTo(box.height, 0); // the wall doesn't reflow
  await tile.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(tile.locator("[data-card-editing]")).toHaveCount(0);
});

test.describe("touch", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("grid tiles keep their controls visible (D-442)", async ({ page }) => {
    const { tile, menu } = await open(page);
    expect(await menu()).toBe(1);
    const options = tile.getByRole("button", { name: /^Options for/ });
    expect((await options.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    await options.tap();
    await expect(page.getByRole("menuitem", { name: "Delete", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});

test("cards in a row share one height, with their tags lined up (D-447)", async ({ page }) => {
  const { tile } = await open(page);
  const rows = await tile.locator("xpath=..").evaluate(list => Object.values(Object.groupBy([...list.querySelectorAll(".reference-tile")].map(card => {
    const box = card.getBoundingClientRect();
    return { top: Math.round(box.top), height: Math.round(box.height), tags: Math.round(card.lastElementChild!.getBoundingClientRect().top), title: Math.round(card.querySelector("[data-tile-text] p")!.getBoundingClientRect().height) };
  }), card => card.top)) as { height: number; tags: number; title: number }[][]);
  expect(rows.some(row => new Set(row.map(card => card.title)).size > 1)).toBe(true); // the sample has mixed title lengths
  for (const row of rows) for (const key of ["height", "tags"] as const) expect(new Set(row.map(card => card[key])).size).toBe(1);
  await page.screenshot({ path: "test-results/grid-heights.png" });
});
