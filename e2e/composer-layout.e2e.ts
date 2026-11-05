import { expect, test } from "@playwright/test";

function isRound(element: Element) {
  const bounds = element.getBoundingClientRect();
  return parseFloat(getComputedStyle(element).borderTopLeftRadius) >= Math.min(bounds.width, bounds.height) / 2;
}

test("empty and populated composers share the dock glass", async ({ page }) => {
  await page.goto("/tokens#workspace");
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  const add = workspace.getByRole("form", { name: "Add inspiration" });
  const glass = (element: Element) => {
    const style = getComputedStyle(element);
    return { background: style.backgroundColor, blur: style.backdropFilter, border: style.borderTopColor, shadow: style.boxShadow };
  };
  await expect(add).toBeVisible();
  const empty = await add.evaluate(glass);
  expect(empty.blur).toBe("blur(20px) saturate(1.1)");
  const popular = workspace.getByRole("radio", { name: "Popular", exact: true });
  await expect(async () => { await popular.click(); await expect(popular).toBeChecked({ timeout: 1000 }); }).toPass();
  const dock = workspace.getByRole("toolbar", { name: "Canvas tools" });
  await expect(dock).toBeVisible();
  expect(await dock.evaluate(glass)).toEqual(empty);
  await dock.getByRole("button", { name: "Add new", exact: true }).click();
  await expect(add).toBeVisible();
  expect(await add.evaluate(glass)).toEqual(empty);
});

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
  for (const button of await dock.getByRole("button").all()) {
    expect(await button.evaluate(isRound)).toBe(true);
    await expect(button).toHaveCSS("corner-shape", /^(round|superellipse\(1\))$/);
    if (await button.isEnabled()) {
      await button.hover();
      expect(await button.evaluate(isRound)).toBe(true);
      await button.focus();
      expect(await button.evaluate(isRound)).toBe(true);
    }
  }
  const searchBox = (await search.boundingBox())!, addBox = (await add.boundingBox())!;
  await expect(dock).toHaveCSS("border-radius", width < 640 ? "28px" : "9999px");
  if (width === 360) {
    const bounds = (await dock.boundingBox())!;
    await page.screenshot({ path: test.info().outputPath("mobile-search-dock.png"), clip: {
      x: Math.max(0, bounds.x - 8), y: Math.max(0, bounds.y - 8), width: bounds.width + 16, height: bounds.height + 16,
    } });
  }
  await expect(page.locator(".workspace-dock-shell .workspace-aura")).toHaveCSS("height", `${(await dock.boundingBox())!.height + 16}px`);
  if (width < 640) {
    expect(searchBox.x).toBeCloseTo(addBox.x, 0);
    expect(addBox.y - searchBox.y - searchBox.height).toBeCloseTo(8, 0);
  } else {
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
  // Three rows (D-264): the action buttons share one row below the text, at every width.
  const rows = new Set<number>();
  for (const name of buttons) {
    expect(await form.getByRole("button", { name, exact: true }).evaluate(isRound)).toBe(true);
    const button = (await form.getByRole("button", { name, exact: true }).boundingBox())!;
    expect(button.y).toBeGreaterThanOrEqual(textBox.y + textBox.height);
    rows.add(Math.round(button.y));
  }
  expect(rows.size).toBe(1);
  const bounds = (await form.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
  expect(await text.evaluate((el: HTMLTextAreaElement) => el.scrollHeight > el.clientHeight)).toBe(true);
  if (width === 360) await page.screenshot({ path: test.info().outputPath("mobile-composer.png"), clip: {
    x: Math.max(0, bounds.x - 8), y: Math.max(0, bounds.y - 8), width: bounds.width + 16, height: bounds.height + 16,
  } });
});

test("tag suggestions open above the composer, clear of its links and chips", async ({ page }) => {
  await page.goto("/tokens#workspace");
  const add = page.getByRole("region", { name: "Workspace preview" }).getByRole("form", { name: "Add inspiration" });
  await add.getByRole("button", { name: "Add a tag" }).click();
  await add.getByRole("combobox", { name: "Add tags" }).fill("#m");
  const list = add.locator("[cmdk-list]");
  await expect(list).toBeVisible();
  const [listBox, formBox] = [await list.boundingBox(), await add.boundingBox()];
  expect(listBox!.y + listBox!.height).toBeLessThanOrEqual(formBox!.y);
  await expect(list).toHaveCSS("mask-image", "none"); // no edge fade on a short list
});
