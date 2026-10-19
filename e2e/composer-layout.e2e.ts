import { expect, test } from "@playwright/test";

for (const width of [360, 1280]) test(`composer controls align at the bottom at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 800 });
  await page.goto("/tokens#workspace");
  const popular = page.getByRole("radio", { name: "Popular", exact: true });
  await expect(async () => {
    await popular.click();
    await expect(popular).toBeChecked({ timeout: 1000 });
  }).toPass();
  const dock = page.getByRole("toolbar", { name: "Canvas tools" });
  const search = dock.getByRole("searchbox");
  const add = dock.getByRole("button", { name: "Add new" });
  const searchBox = (await search.boundingBox())!, addBox = (await add.boundingBox())!;
  await expect(dock).toHaveCSS("border-radius", width < 640 ? "28px" : "9999px");
  if (width === 360) {
    const bounds = (await dock.boundingBox())!;
    await page.screenshot({ path: test.info().outputPath("mobile-search-dock.png"), clip: {
      x: Math.max(0, bounds.x - 8), y: Math.max(0, bounds.y - 8), width: bounds.width + 16, height: bounds.height + 16,
    } });
  }
  await expect(page.locator(".workspace-dock-shell .workspace-aura")).toHaveCSS("height", "74px");
  {
    expect(searchBox.x - addBox.x - addBox.width).toBeCloseTo(8, 0);
    expect(Math.abs(searchBox.y - addBox.y)).toBeLessThan(1);
  }
  await add.click();
  const form = page.getByRole("form", { name: "Add inspiration", exact: true });
  const text = form.getByLabel("Links, and what they are", { exact: true });
  await text.fill(Array.from({ length: 20 }, (_, i) => `Inspiration ${i}: Describe the layout, typography and motion in detail.`).join("\n"));
  await expect(text).toHaveCSS("height", "160px");
  const textBox = (await text.boundingBox())!;
  const buttons = ["Close", "Add a tag", "Add"];
  for (const name of buttons) {
    const button = (await form.getByRole("button", { name, exact: true }).boundingBox())!;
    if (width < 640) expect(button.y - textBox.y - textBox.height).toBeCloseTo(8, 0);
    else expect(Math.abs(button.y + button.height - textBox.y - textBox.height)).toBeLessThan(1);
  }
  const bounds = (await form.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
  expect(await text.evaluate((el: HTMLTextAreaElement) => el.scrollHeight > el.clientHeight)).toBe(true);
  if (width === 360) await page.screenshot({ path: test.info().outputPath("mobile-composer.png"), clip: {
    x: Math.max(0, bounds.x - 8), y: Math.max(0, bounds.y - 8), width: bounds.width + 16, height: bounds.height + 16,
  } });
});
