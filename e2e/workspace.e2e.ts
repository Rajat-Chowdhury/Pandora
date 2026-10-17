import { expect, test } from "@playwright/test";

test("workspace dock and profile panels work with a keyboard", async ({ page }) => {
  await page.goto("/tokens#workspace");
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  await expect(workspace.getByRole("toolbar", { name: "Canvas tools" })).toBeVisible();
  await expect(workspace.getByRole("img", { name: "Pandora", exact: true })).toHaveCount(0);
  await expect(workspace.locator("header").getByText("Your inspirations", { exact: true })).toHaveCount(0);
  await expect(workspace.getByRole("button", { name: "Reset view", exact: true })).toBeVisible();
  await expect(workspace.getByRole("button", { name: /^Zoom (in|out)$/ })).toHaveCount(0);
  await expect(workspace.getByText("100%", { exact: true })).toHaveCount(0);
  const profile = workspace.getByRole("button", { name: "Open profile menu" });
  await profile.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Profile", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Profile", exact: true })).toBeVisible();
  await expect(page.getByText("preview@example.com", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(profile).toBeFocused();
  await profile.click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await page.keyboard.press("Escape");
  await workspace.getByRole("button", { name: "Add new" }).click();
  await expect(page.getByRole("dialog", { name: "Add inspiration" })).toBeVisible();
  await expect(page.getByLabel("Link URL")).toBeVisible();
  await page.keyboard.press("Escape");
  await workspace.getByRole("button", { name: "Filters" }).click();
  await expect(page.getByRole("dialog", { name: "Filters" })).toBeVisible();
});

test("workspace fits mobile and respects reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tokens#workspace");
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  const dock = workspace.getByRole("toolbar", { name: "Canvas tools" });
  await expect(dock).toBeVisible();
  const bounds = await dock.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(360);
  await workspace.getByRole("button", { name: "Add new" }).click();
  const dialog = page.getByRole("dialog", { name: "Add inspiration" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS("animation-name", "none");
  await expect(dialog).toHaveCSS("transition-property", "none");
  await expect(dialog).toHaveCSS("transform", "none");
  await expect(page.getByLabel("Link URL")).toBeFocused(); // real capture dialog: paste-and-go
  await page.keyboard.press("Escape");
  await expect(workspace.getByRole("button", { name: "Add new" })).toBeFocused();
});

test("tools open above the dock without blocking the graph", async ({ page }) => {
  await page.goto("/tokens#workspace");
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  await expect(workspace.getByRole("searchbox")).toHaveCount(0);
  for (const [buttonName, panelName] of [["Add new", "Add inspiration"], ["Search", "Search inspirations"], ["Filters", "Filters"]]) {
    const trigger = workspace.getByRole("button", { name: buttonName, exact: true });
    await trigger.click();
    const panel = page.getByRole("dialog", { name: panelName, exact: true });
    await expect(panel).toBeVisible();
    await expect(panel).toHaveCSS("opacity", "1");
    const dockBounds = await workspace.getByRole("toolbar").boundingBox();
    const panelBounds = await panel.boundingBox();
    expect(panelBounds!.y + panelBounds!.height).toBeLessThan(dockBounds!.y);
    expect(Math.abs(panelBounds!.width - dockBounds!.width)).toBeLessThan(1);
    await expect(page.locator('[data-slot="dialog-overlay"]')).toHaveCount(0);
    await expect(workspace.getByRole("region", { name: "Graph canvas" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  }
  await workspace.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search inspirations" }).fill("motion studies");
  await page.keyboard.press("Escape");
  await workspace.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "Search inspirations" })).toHaveValue("motion studies");
  await workspace.getByRole("button", { name: "Filters", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Filters", exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
});

test("mesh has a safe fallback when WebGL is unavailable", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: Parameters<typeof original>) {
      if (String(args[0]).startsWith("webgl")) return null;
      return original.apply(this, args);
    } as typeof original;
  });
  await page.goto("/tokens#workspace");
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  await expect(workspace.getByRole("button", { name: "Search", exact: true })).toBeVisible();
  await workspace.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "Search inspirations" })).toBeVisible();
  await expect(workspace.locator('[data-paper-shader] canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("profile is a rounded pill and only Add traces its border once", async ({ page }) => {
  await page.goto("/tokens#workspace");
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  const profile = workspace.getByRole("button", { name: "Open profile menu" });
  const bounds = await profile.boundingBox();
  expect(bounds!.width).toBeGreaterThan(bounds!.height);
  await expect(profile).toHaveCSS("border-radius", "9999px");
  const add = workspace.getByRole("button", { name: "Add new" });
  const idleFill = await add.evaluate((el) => getComputedStyle(el).backgroundImage);
  await add.hover();
  await expect(add).toHaveCSS("background-image", idleFill);
  await expect(add).toHaveCSS("transition-property", "opacity, box-shadow");
  expect(await add.evaluate((el) => getComputedStyle(el, "::before").animationIterationCount)).toBe("1");
  await expect.poll(() => add.evaluate((el) => parseFloat(getComputedStyle(el, "::before").getPropertyValue("--border-angle")))).toBe(360);
  await page.mouse.move(0, 0);
  expect(await add.evaluate((el) => getComputedStyle(el, "::before").opacity)).toBe("0");
  const search = workspace.getByRole("button", { name: "Search", exact: true });
  await search.hover();
  expect(await search.evaluate((el) => getComputedStyle(el, "::before").content)).toBe("none");
  await expect(search).toHaveCSS("box-shadow", "none");
  await expect(search).toHaveCSS("background-color", "rgba(255, 255, 255, 0.08)");
  await search.click();
  await expect(search).toHaveCSS("background-color", /^(oklch\(1 0 0\)|lab\(100 0 0\)|rgb\(255, 255, 255\))$/);
  await page.keyboard.press("Escape");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await add.hover();
  expect(await add.evaluate((el) => getComputedStyle(el, "::before").animationName)).toBe("none");
});

test("source toggle, frosted profile menu and motion setting work", async ({ page }) => {
  await page.goto("/tokens#workspace");
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  const popular = workspace.getByRole("radio", { name: "Popular", exact: true });
  const yourTags = workspace.getByRole("radio", { name: "Your tags", exact: true });
  await expect(yourTags).toBeChecked();
  await expect(yourTags).toHaveCSS("background-color", /^(oklch\(1 0 0\)|lab\(100 0 0\)|rgb\(255, 255, 255\))$/);
  await popular.click();
  await expect(popular).toBeChecked();
  await expect(workspace.getByRole("region", { name: "Popular graph" })).toBeVisible(); // the curated CollectUI graph (D-73)
  await yourTags.click();
  await expect(workspace.getByRole("heading", { name: "Room for inspiration." })).toBeVisible();
  await workspace.getByRole("button", { name: "Open profile menu" }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toHaveCSS("padding", "8px");
  const before = await page.getByRole("menuitem", { name: "Profile", exact: true }).boundingBox();
  await page.getByRole("menuitem", { name: "Profile", exact: true }).hover();
  const after = await page.getByRole("menuitem", { name: "Profile", exact: true }).boundingBox();
  expect(after).toEqual(before);
  const menuBounds = await menu.boundingBox();
  expect(after!.x - menuBounds!.x).toBeGreaterThanOrEqual(8);
  await page.getByRole("menuitem", { name: "Settings" }).click();
  const motion = page.getByRole("switch", { name: "Background motion" });
  await expect(motion).toBeChecked();
  const thumb = motion.locator('[data-slot="switch-thumb"]');
  await expect(thumb).toHaveCSS("translate", "calc(100% - 2px)");
  await motion.click();
  await expect(motion).not.toBeChecked();
  await expect(thumb).toHaveCSS("translate", "0px");
  await motion.focus();
  await page.keyboard.press("Space");
  await expect(motion).toBeChecked();
  await expect(thumb).toHaveCSS("translate", "calc(100% - 2px)");
  await page.keyboard.press("Space");
  await page.keyboard.press("Escape");
  await expect(workspace.locator('.workspace-aura > div')).toHaveCSS("transform", "none");
  await workspace.getByRole("button", { name: "Filters", exact: true }).click();
  const tags = page.getByRole("dialog", { name: "Filters", exact: true }).getByRole("switch", { name: "Tags", exact: true });
  await expect(tags).toBeEnabled(); // live since D-109, and kept in the URL
  await expect(tags).toBeChecked();
  await tags.click();
  await expect(page).toHaveURL(/tags=false/);
});
