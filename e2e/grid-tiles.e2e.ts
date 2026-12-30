import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page) => {
  await page.goto("/tokens/workspace?sample=1&layout=grid");
  const tile = page.getByRole("list", { name: "Saved links", exact: true }).locator(":scope > li").nth(1);
  await expect(tile).toBeVisible();
  const opacity = (selector: string) => () => tile.locator(selector).evaluate(el => Number(getComputedStyle(el).opacity));
  return { tile, actions: opacity("[data-tile-actions]"), heart: opacity("[data-tile-favorite]") };
};

test("grid tiles are pictures until hovered or focused (D-441)", async ({ page }) => {
  const { tile, actions, heart } = await open(page);
  await page.mouse.move(0, 0);
  await expect.poll(actions).toBe(0);
  await tile.hover();
  await expect.poll(actions).toBe(1);
  await expect.poll(heart).toBe(1);
  await page.mouse.move(0, 0);
  await expect.poll(actions).toBe(0);
  const link = tile.getByRole("link", { name: /^Open / });
  await expect(link).toHaveAttribute("href", /^https?:/);
  await link.focus();
  await expect.poll(actions).toBe(1);
  // The whole picture is the link, but the controls on it stay their own.
  const box = (await tile.boundingBox())!;
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("a")?.target, [box.x + box.width / 2, box.y + 30])).toBe("_blank");
  await tile.getByRole("button", { name: /^Options for/ }).press("Enter");
  await page.getByRole("menuitem", { name: "Edit", exact: true }).press("Enter");
  await expect(tile.locator("[data-card-editing]")).toBeVisible();
  expect((await tile.boundingBox())!.height).toBeCloseTo(box.height, 0); // the wall doesn't reflow
  await tile.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(tile.locator("[data-card-editing]")).toHaveCount(0);
});

test.describe("touch", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("grid tiles keep a caption and reachable controls (D-441)", async ({ page }) => {
    const { tile, actions } = await open(page);
    expect(await actions()).toBe(1);
    await expect(tile.locator("[data-tile-open]")).toBeHidden();
    const options = tile.getByRole("button", { name: /^Options for/ });
    expect((await options.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    await options.tap();
    await expect(page.getByRole("menuitem", { name: "Delete", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});
