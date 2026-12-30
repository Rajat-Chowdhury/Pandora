import { expect, test, type Page } from "@playwright/test";

// The empty canvas has one action, the centred Add pill, and no dock (D-140). The sample library has nodes, so the dock is there.
const showDock = async (page: Page) => {
  await page.goto("/tokens/workspace?sample=1");
  await expect(page.getByRole("toolbar", { name: "Canvas tools" })).toBeVisible();
};

test("typing does not reset the glow motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/tokens#workspace");
  const field = page.locator(".workspace [data-mesh-field]");
  const scale = () => field.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).a);
  await expect.poll(scale).toBeGreaterThan(1.0601);
  let previous = await scale();
  for (const draft of ["m", "motion", "motion card"]) {
    await page.getByLabel("Links, and what they are", { exact: true }).fill(draft); // the centred pill on the empty canvas
    const current = await scale();
    expect(current).toBeGreaterThanOrEqual(previous);
    previous = current;
  }
});

test("dock light washes in and recedes instead of appearing instantly", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await showDock(page);
  const search = page.getByRole("searchbox", { name: "Search inspirations", exact: true }); // D-132: always an input in the dock
  await search.click();
  await expect(search).toBeFocused();
  await page.keyboard.press("Escape");
  const workspace = page.locator(".workspace");
  await expect(workspace).toHaveAttribute("data-populated", "true");
  await expect(workspace).toHaveAttribute("data-loading", "false");
  const aura = workspace.locator(".workspace-aura");
  await expect(aura).toHaveCSS("opacity", "0");
  await expect(aura).toHaveCSS("transform", "matrix(0.97, 0, 0, 0.97, 0, 0)");
  await search.click();
  await expect(search).toBeFocused();
  await expect(workspace).toHaveAttribute("data-loading", "false");
  await expect(aura).toHaveCSS("opacity", "0");
  await workspace.evaluate((el) => el.setAttribute("data-loading", "true"));
  await expect(aura).toHaveCSS("transition-delay", "0.4s");
  await page.waitForTimeout(150);
  expect(Number(await aura.evaluate((el) => getComputedStyle(el).opacity))).toBe(0);
  await expect(aura).toHaveCSS("opacity", "0.18");
  await expect(aura).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
  await workspace.evaluate((el) => el.setAttribute("data-loading", "false"));
  await expect(aura).toHaveCSS("opacity", "0");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await workspace.evaluate((el) => el.setAttribute("data-loading", "true"));
  await expect(aura).toHaveCSS("transition-property", "none");
  await expect(aura).toHaveCSS("opacity", "0.18");
});

test("processing light travels along composer borders and stops with motion preferences", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await showDock(page);
  const workspace = page.locator(".workspace");
  const dock = page.getByRole("toolbar", { name: "Canvas tools" });
  const edge = () => dock.evaluate((el) => {
    const style = getComputedStyle(el, "::after");
    return { opacity: style.opacity, angle: style.getPropertyValue("--processing-angle"), animation: style.animationName, state: style.animationPlayState, pointer: style.pointerEvents, mask: style.maskComposite };
  });
  await expect(workspace).toHaveAttribute("data-loading", "false");
  await expect.poll(async () => (await edge()).opacity).toBe("0");
  expect(await edge()).toMatchObject({ state: "paused", pointer: "none" });
  expect((await edge()).mask).toContain("exclude");
  await workspace.evaluate((el) => el.setAttribute("data-loading", "true"));
  await expect.poll(async () => (await edge()).opacity).toBe("0.55");
  const angle = (await edge()).angle;
  await expect.poll(async () => (await edge()).angle).not.toBe(angle);
  const box = (await dock.boundingBox())!;
  await page.screenshot({ path: test.info().outputPath("processing-border.png"), clip: { x: box.x - 12, y: box.y - 16, width: box.width + 24, height: box.height + 32 } });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(async () => (await edge()).animation).toBe("none");
  await expect.poll(async () => (await edge()).opacity).toBe("0.55");
  await workspace.evaluate((el) => el.setAttribute("data-loading", "false"));
  await expect.poll(async () => (await edge()).opacity).toBe("0");
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  const form = page.getByRole("form", { name: "Add inspiration", exact: true });
  await workspace.evaluate((el) => { el.setAttribute("data-loading", "true"); el.setAttribute("data-background-motion", "false"); });
  await expect.poll(() => form.evaluate((el) => getComputedStyle(el, "::after").opacity)).toBe("0.55");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(() => form.evaluate((el) => getComputedStyle(el, "::after").animationName)).toBe("none");
});

test("empty canvas starts capture from the central link input", async ({ page }) => {
  const releaseRequests: (() => void)[] = [];
  let holdNextRequest = false;
  await page.route(/\/tokens(?:\?.*)?$/, async (route) => {
    if (route.request().method() === "POST" && holdNextRequest) {
      holdNextRequest = false;
      await new Promise<void>((resolve) => releaseRequests.push(resolve));
    }
    await route.continue();
  });
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/tokens#workspace");
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  const pill = page.getByRole("form", { name: "Add inspiration", exact: true });
  const link = page.getByLabel("Links, and what they are", { exact: true });
  await expect(pill).toBeVisible();
  await expect(workspace.getByRole("toolbar")).toHaveCount(0); // D-140: no dock on the empty canvas
  const bounds = await pill.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(360);
  await link.fill("not-a-link");
  await link.press("Enter");
  await expect(page.getByText("No asset found. Please attach a link to add.")).toBeVisible(); // D-212
  for (const url of ["https://example.com/design", "https://example.com/motion"]) {
    await link.fill(url);
    holdNextRequest = true;
    await link.press("Enter");
    await expect(page.locator(".workspace")).toHaveAttribute("data-loading", "true");
    await expect.poll(() => releaseRequests.length).toBeGreaterThan(0);
    releaseRequests.splice(0).forEach((release) => release());
    await expect(page.locator(".workspace")).toHaveAttribute("data-loading", "false");
    await expect(page).toHaveURL(/\/tokens#workspace$/);
    await page.keyboard.press("Escape");
    await expect(pill).toBeVisible(); // the empty canvas's pill has nothing to close back to
  }
});

test("profile export offers downloads and handles failed requests", async ({ page, request }) => {
  const signedOut = await request.get("/api/export?format=json");
  expect(signedOut.status()).toBe(401);
  expect(signedOut.headers()["cache-control"]).toContain("no-store");
  expect((await request.get("/api/export?format=html")).status()).toBe(400);
  await page.goto("/tokens#workspace");
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menuitem", { name: "Export graph", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Export graph" });
  await expect(panel).toBeVisible();
  await expect(panel).toBeFocused();
  await expect(panel).toHaveCSS("outline-style", "none");
  await page.route("**/api/export?format=*", (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "export fixture" }));
  for (const [name, ext] of [["JSON", "json"], ["CSV", "csv"], ["Markdown", "md"]]) {
    const download = page.waitForEvent("download");
    await panel.getByRole("button", { name, exact: true }).click();
    expect((await download).suggestedFilename()).toBe(`pandora-graph.${ext}`);
  }
  await page.route("**/api/export?format=*", (route) => route.fulfill({ status: 500, body: "failure" }));
  await panel.getByRole("button", { name: "JSON", exact: true }).click();
  await expect(panel.getByRole("status")).toContainText("Export failed");
  await expect(panel.getByRole("button", { name: "JSON", exact: true })).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Open profile menu" })).toBeFocused();
});

test("populated canvas keeps capture glow confined behind the dock", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await showDock(page);
  const workspace = page.locator(".workspace");
  await page.getByRole("searchbox", { name: "Search inspirations", exact: true }).click();
  await page.keyboard.press("Escape");
  // Exercise the populated presentation without creating records in a user's library.
  await workspace.evaluate((el) => el.setAttribute("data-populated", "true"));
  await expect(workspace).toHaveCSS("background-color", "rgb(14, 14, 16)");
  const glow = () => workspace.evaluate((el) => {
    const style = getComputedStyle(el.querySelector(".workspace-aura")!);
    return { opacity: style.opacity, height: style.height, bottom: style.bottom, pointerEvents: style.pointerEvents, transition: style.transitionProperty };
  });
  await expect(workspace).toHaveAttribute("data-loading", "false");
  await expect(workspace.locator(".workspace-aura")).toHaveCSS("opacity", "0");
  expect(await glow()).toMatchObject({ opacity: "0", height: "74px", bottom: "-8px", pointerEvents: "none", transition: "none" });
  await expect(workspace.locator(".workspace-aura")).toHaveCSS("filter", "blur(12px)");
  await expect(workspace.locator(".workspace-aura")).toHaveCSS("mask-image", "none");
  await expect(workspace.locator(".workspace-aura [data-mesh-field]")).toHaveCount(0);
  const auraBounds = (await workspace.locator(".workspace-aura").boundingBox())!;
  const dockBounds = (await page.getByRole("toolbar", { name: "Canvas tools" }).boundingBox())!;
  expect(Math.abs(auraBounds.y + auraBounds.height / 2 - (dockBounds.y + dockBounds.height / 2))).toBeLessThan(1);
  for (const open of [() => page.getByRole("button", { name: "Add new", exact: true }).click(), () => page.getByRole("searchbox", { name: "Search inspirations", exact: true }).click()]) {
    await open();
    await expect(workspace).toHaveAttribute("data-loading", "false");
    expect((await glow()).opacity).toBe("0");
    await expect(workspace.locator(".workspace-task-pattern")).toHaveCount(0);
    await page.keyboard.press("Escape");
    expect((await glow()).opacity).toBe("0");
  }
  await page.clock.install();
  const input = page.getByRole("searchbox", { name: "Search inspirations", exact: true });
  await input.fill("motion");
  await expect(workspace).toHaveAttribute("data-loading", "false");
  await input.press("Enter");
  expect((await glow()).opacity).toBe("0");
  await page.clock.runFor(1100);
  await expect(workspace).toHaveAttribute("data-loading", "false");
  expect((await glow()).opacity).toBe("0");
  await expect(page.getByRole("toolbar", { name: "Canvas tools" })).toBeVisible(); // searching keeps the dock
  await input.fill("");
  await page.clock.runFor(10);
  await expect(workspace).toHaveAttribute("data-loading", "false");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  expect((await glow()).opacity).toBe("0");
});

test("workspace dock and profile panels work with a keyboard", async ({ page }) => {
  await showDock(page);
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
  await page.getByRole("menuitem", { name: "Edit profile", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Profile", exact: true })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Profile", exact: true }).locator("[data-account-chip]")).toContainText("Google");
  await expect(page.getByRole("dialog", { name: "Profile", exact: true }).getByText("preview@example.com", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(profile).toBeFocused();
  await profile.click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await page.keyboard.press("Escape");
  await workspace.getByRole("button", { name: "Add new" }).click();
  await expect(page.getByRole("form", { name: "Add inspiration" })).toBeVisible();
  await expect(page.getByLabel("Links, and what they are")).toBeVisible();
  await page.keyboard.press("Escape");
  await workspace.getByRole("button", { name: "Filters" }).click();
  await expect(page.getByRole("dialog", { name: "Filters" })).toBeVisible();
});

test("workspace fits mobile and respects reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await showDock(page);
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  const dock = workspace.getByRole("toolbar", { name: "Canvas tools" });
  await expect(dock).toBeVisible();
  const bounds = await dock.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(360);
  await workspace.getByRole("button", { name: "Add new" }).click();
  const pill = page.getByRole("form", { name: "Add inspiration" });
  await expect(pill).toBeVisible();
  await expect(pill).toHaveCSS("animation-name", "none");
  await expect(pill).toHaveCSS("transition-property", "none");
  await expect(pill).toHaveCSS("transform", "none");
  const pillBounds = await pill.boundingBox(); // the pill takes the dock's place and fits a phone
  expect(pillBounds!.x).toBeGreaterThanOrEqual(0);
  expect(pillBounds!.x + pillBounds!.width).toBeLessThanOrEqual(360);
  await expect(page.getByLabel("Links, and what they are")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(workspace.getByRole("button", { name: "Add new" })).toBeFocused();
});

test("tools open above the dock without blocking the graph", async ({ page }) => {
  await showDock(page);
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  await expect(workspace.getByRole("searchbox")).toHaveCount(1); // D-132: search lives in the dock
  const add = workspace.getByRole("button", { name: "Add new", exact: true });
  await add.click();
  await expect(page.getByRole("form", { name: "Add inspiration", exact: true })).toBeVisible(); // D-121: the dock becomes the pill
  await expect(workspace.getByRole("toolbar")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(workspace.getByRole("toolbar")).toBeVisible();
  await expect(add).toBeFocused();
  for (const [buttonName, panelName] of [["Filters", "Filters"]]) {
    const trigger = workspace.getByRole("button", { name: buttonName, exact: true });
    await trigger.click();
    const panel = page.getByRole("dialog", { name: panelName, exact: true });
    await expect(panel).toBeVisible();
    await expect(panel).toHaveCSS("opacity", "1");
    const dockBounds = await workspace.getByRole("toolbar").boundingBox();
    const panelBounds = await panel.boundingBox();
    expect(panelBounds!.y + panelBounds!.height).toBeLessThan(dockBounds!.y);
    await expect.poll(async () => Math.abs((await panel.boundingBox())!.width - (await workspace.getByRole("toolbar").boundingBox())!.width)).toBeLessThan(1);
    await expect(page.locator('[data-slot="dialog-overlay"]')).toHaveCount(0);
    await expect(workspace.getByRole("region", { name: "Graph canvas" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  }
  await page.getByRole("searchbox", { name: "Search inspirations" }).fill("motion studies");
  await expect(page.getByRole("searchbox", { name: "Search inspirations" })).toHaveValue("motion studies");
  await page.keyboard.press("Escape"); // Escape clears the dock search
  await expect(page.getByRole("searchbox", { name: "Search inspirations" })).toHaveValue("");
  await expect(page.getByRole("searchbox", { name: "Search inspirations" })).toHaveCSS("outline-style", "none");
  await page.keyboard.press("Escape");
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
  await expect(workspace.getByRole("form", { name: "Add inspiration", exact: true })).toBeVisible();
  await workspace.getByLabel("Links, and what they are", { exact: true }).fill("still usable without WebGL");
  await expect(workspace.locator('[data-paper-shader] canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Send retains the pointer cloud and dispersal alongside the Add pill", async ({ page }) => {
  await showDock(page);
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  const add = workspace.getByRole("button", { name: "Add new" });
  await expect(add).toHaveAttribute("data-variant", "default");
  const search = workspace.getByRole("searchbox", { name: "Search inspirations", exact: true });
  await search.fill("motion");
  const send = workspace.getByRole("button", { name: "Send search query", exact: true });
  await expect(send).toHaveCSS("overflow", "hidden");
  await send.hover();
  const bounds = (await send.boundingBox())!;
  await page.mouse.move(bounds.x + 7, bounds.y + 12);
  await expect.poll(() => send.evaluate((el) => getComputedStyle(el, "::before").opacity)).toBe("1");
  expect(await send.evaluate((el) => el.style.getPropertyValue("--pointer-x"))).toBe("7px");
  await send.click();
  const ripple = workspace.locator(".workspace-add-ripple");
  await expect(ripple).toBeVisible();
  await expect(ripple).toHaveCSS("animation-name", "add-cloud-disperse");
  await expect(ripple).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await search.press("Enter");
  await expect(ripple).toHaveCount(0);
});

test("Add pill has a grey base and an aurora on hover and keyboard focus", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await showDock(page);
  const add = page.getByRole("button", { name: "Add new", exact: true });
  await expect(add).toHaveText("Add");
  await expect(add).toHaveCSS("background-color", "rgb(35, 35, 34)");
  const glow = () => add.evaluate((el) => ({ wash: getComputedStyle(el, "::before").opacity, edge: getComputedStyle(el, "::after").opacity, angle: getComputedStyle(el, "::after").getPropertyValue("--processing-angle"), animation: getComputedStyle(el, "::after").animationName }));
  await expect.poll(async () => (await glow()).wash).toBe("0");
  await add.hover();
  await expect.poll(async () => (await glow()).wash).toBe("0.3");
  await expect.poll(async () => (await glow()).edge).toBe("0.65");
  const angle = (await glow()).angle;
  await expect.poll(async () => (await glow()).angle).not.toBe(angle);
  const box = (await page.getByRole("toolbar", { name: "Canvas tools" }).boundingBox())!;
  await page.screenshot({ path: test.info().outputPath("add-aurora.png"), clip: { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 } });
  await page.mouse.move(0, 0);
  await expect.poll(async () => (await glow()).wash).toBe("0");
  await add.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect.poll(async () => (await glow()).edge).toBe("0.65");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(async () => (await glow()).animation).toBe("none");
  await page.getByRole("searchbox", { name: "Search inspirations", exact: true }).fill("motion");
  const palettes = await page.locator(".workspace").evaluate((el) => {
    const colors = (selector: string, pseudo: string) => [...new Set(getComputedStyle(el.querySelector(selector)!, pseudo).backgroundImage.match(/(?:oklch|lab|rgba?)\([^)]+\)/g))].filter(color => color !== "rgba(0, 0, 0, 0)").sort();
    return [colors(".workspace-dock", "::after"), colors(".workspace-add-opener", "::before"), colors(".workspace-add", "::before")];
  });
  expect(palettes[0]).toHaveLength(8); // D-435: the full brand spectrum
  expect(palettes[1]).toEqual(palettes[0]);
  expect(palettes[2]).toHaveLength(5); // D-434: the shared pointer cloud: sky, blue, deep, rust, orange
  expect(palettes[0]).toEqual(expect.arrayContaining(palettes[2]));
  await add.press("Enter");
  await expect(page.getByRole("form", { name: "Add inspiration", exact: true })).toBeVisible();
});

test("Add submit shares the search cloud and ripple with keyboard and reduced-motion support", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await showDock(page);
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  await workspace.getByRole("button", { name: "Add new", exact: true }).click();
  const form = workspace.getByRole("form", { name: "Add inspiration", exact: true });
  const input = form.getByLabel("Links, and what they are", { exact: true });
  // Text without a URL exercises activation without saving or fetching anything.
  await input.fill("A motion reference");
  const add = form.getByRole("button", { name: "Add", exact: true });
  await expect(add).toHaveCSS("overflow", "hidden");
  const bounds = (await add.boundingBox())!;
  await page.mouse.move(bounds.x + 7, bounds.y + 12);
  await expect.poll(() => add.evaluate((el) => getComputedStyle(el, "::before").opacity)).toBe("1");
  expect(await add.evaluate((el) => el.style.getPropertyValue("--pointer-x"))).toBe("7px");
  await add.click();
  const ripple = form.locator(".workspace-add-ripple");
  await expect(ripple).toBeVisible();
  await expect(ripple).toHaveCSS("animation-name", "add-cloud-disperse");
  await page.screenshot({ path: test.info().outputPath("add-cloud.png") });
  await expect(ripple).toHaveCount(0);
  await input.press("Enter");
  await expect(ripple).toBeVisible();
  await expect(ripple).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await add.focus();
  await add.press("Enter");
  await expect(ripple).toHaveCount(0);
});

test("view toggle, frosted profile menu and motion setting work", async ({ page }) => {
  await showDock(page);
  const workspace = page.getByRole("region", { name: "Workspace preview" });
  const graph = workspace.getByRole("radio", { name: "Graph", exact: true });
  const grid = workspace.getByRole("radio", { name: "Grid", exact: true });
  await expect(graph).toBeChecked();
  await graph.hover();
  await expect(graph).toHaveCSS("color", "rgb(28, 28, 28)");
  await expect(graph).toHaveCSS("background-image", /linear-gradient/);
  await grid.click();
  await expect(grid).toBeChecked();
  await expect(workspace.getByRole("list", { name: "Saved links", exact: true }).getByRole("listitem").first()).toBeVisible();
  await graph.click();
  await expect(workspace.getByRole("list", { name: "Saved links", exact: true })).toHaveCount(0);
  await page.goto("/tokens#workspace"); // the empty canvas keeps its mesh, which the motion setting stills
  await workspace.getByRole("button", { name: "Open profile menu" }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toHaveCSS("padding", "8px");
  await expect(menu).toHaveCSS("outline-style", "none");
  const before = await page.getByRole("menuitem", { name: "Edit profile", exact: true }).boundingBox();
  await page.getByRole("menuitem", { name: "Edit profile", exact: true }).hover();
  const after = await page.getByRole("menuitem", { name: "Edit profile", exact: true }).boundingBox();
  expect(after).toEqual(before);
  const menuBounds = await menu.boundingBox();
  expect(after!.x - menuBounds!.x).toBeGreaterThanOrEqual(8);
  const motion = page.getByRole("menuitemcheckbox", { name: "Reduce motion", exact: true });
  await expect(motion).not.toBeChecked();
  await motion.click();
  await expect(motion).toBeChecked();
  await motion.focus();
  await page.keyboard.press("Space");
  await expect(motion).not.toBeChecked();
  await page.keyboard.press("Space");
  await page.keyboard.press("Escape");
  await expect(workspace.locator('[data-mesh-field]')).toHaveCSS("transform", "none");
  await showDock(page); // Filters lives in the dock
  await workspace.getByRole("button", { name: "Filters", exact: true }).click();
  const tags = page.getByRole("dialog", { name: "Filters", exact: true }).getByRole("switch", { name: "Tags", exact: true });
  await expect(tags).toBeEnabled(); // live since D-109, and kept in the URL
  await expect(tags).toBeChecked();
  await tags.click();
  await expect(page).toHaveURL(/tags=false/);
});


test("AI provider uses the shared dark dropdown with keyboard selection", async ({ page }) => {
  await page.goto("/tokens#workspace");
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  await page.getByText("Advanced: use your own AI key", { exact: true }).click();
  await page.getByRole("dialog", { name: "Settings", exact: true }).getByRole("button", { name: "Add new", exact: true }).click();
  const provider = page.getByRole("combobox", { name: "Provider", exact: true });
  await provider.click();
  const list = page.getByRole("listbox");
  await expect(list).toBeVisible();
  await expect(list).toHaveClass(/workspace-menu/);
  await expect(page.getByRole("option", { name: "Gemini", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: "OpenAI", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(provider).toHaveText("OpenAI");
  await expect(provider).toBeFocused();
  await provider.click();
  await page.keyboard.press("Escape");
  await expect(provider).toBeFocused();
  await expect(page.getByRole("dialog", { name: "Settings", exact: true })).toBeVisible();
  await expect(page.locator("#ai-provider")).toHaveJSProperty("tagName", "BUTTON");
});


test("force controls live in a collapsed keyboard-accessible Advanced section", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await showDock(page);
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Filters", exact: true });
  const advanced = panel.getByRole("button", { name: "Advanced", exact: true });
  const repel = panel.getByRole("slider", { name: "Repel", exact: true });
  await expect(advanced).toHaveAttribute("aria-expanded", "false");
  await expect(repel).toHaveCount(0);
  await advanced.focus();
  await page.keyboard.press("Enter");
  await expect(advanced).toHaveAttribute("aria-expanded", "true");
  await expect(repel).toBeVisible();
  const original = await repel.getAttribute("aria-valuenow");
  await repel.focus();
  await page.keyboard.press("ArrowRight");
  await expect(repel).not.toHaveAttribute("aria-valuenow", original!);
  const changed = await repel.getAttribute("aria-valuenow");
  await advanced.click();
  await expect(repel).toHaveCount(0);
  await advanced.click();
  await expect(repel).toHaveAttribute("aria-valuenow", changed!);
  await panel.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(repel).toHaveAttribute("aria-valuenow", original!);
});

test("empty mobile composer puts the text field above its controls", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/tokens#workspace");
  const composer = page.getByRole("form", { name: "Add inspiration", exact: true }); // same pill as the dock's Add (D-140)
  const input = composer.getByLabel("Links, and what they are", { exact: true });
  const submit = composer.getByRole("button", { name: "Add", exact: true });
  await expect(composer).toHaveCSS("border-radius", "28px"); // D-144 squircle
  await expect(input).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const a = (await input.boundingBox())!;
  const b = (await submit.boundingBox())!;
  expect(a.y + a.height).toBeLessThanOrEqual(b.y - 3);
  await expect(composer.getByRole("button", { name: "Close" })).toHaveCount(0); // nothing to close back to
});


test("Add and Search morph the dock into round pills with compact AI status", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await showDock(page);
  const shell = page.locator(".workspace-dock-shell");
  await expect(shell).toHaveCSS("transition-property", "max-width");
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  const add = page.getByRole("form", { name: "Add inspiration", exact: true });
  await expect(add).toHaveCSS("border-radius", "28px"); // D-144 squircle
  await expect(page.getByRole("toolbar", { name: "Canvas tools" })).toBeHidden();
  const close = add.getByRole("button", { name: "Close", exact: true });
  const text = page.getByLabel("Links, and what they are", { exact: true });
  const tags = add.getByRole("button", { name: "Add a tag", exact: true });
  await expect.poll(async () => (await shell.boundingBox())!.width).toBe(672);
  expect((await close.boundingBox())!.x).toBeLessThan((await text.boundingBox())!.x);
  expect((await tags.boundingBox())!.x).toBeGreaterThan((await text.boundingBox())!.x);
  await expect(tags.locator("svg")).toHaveClass(/lucide-tags/);
  const ai = add.getByRole("button", { name: "AI unavailable", exact: true });
  await ai.hover();
  await expect(page.getByRole("dialog", { name: "AI connection", exact: true })).toContainText("No AI right now: you'll tag it yourself.");
  await expect(add.locator("svg.lucide-cloud-alert")).toBeVisible();
  await close.click();
  await expect(page.getByRole("toolbar", { name: "Canvas tools" })).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Search inspirations", exact: true }); // D-132: in the dock, no morph
  await search.click();
  await expect(search).toBeFocused();
  await expect(page.getByRole("toolbar", { name: "Canvas tools" })).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(shell).toHaveCSS("transition-property", "none");
});


test("tag mode preserves the main draft, suggests tags and commits chips on Enter", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await showDock(page);
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  const form = page.getByRole("form", { name: "Add inspiration", exact: true });
  const input = page.getByLabel("Links, and what they are", { exact: true });
  const draft = "https://example.com/design an animated button";
  await input.fill(draft);
  const toggle = form.getByRole("button", { name: "Add a tag", exact: true });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(input).toHaveValue(draft);
  const tags = form.getByRole("combobox", { name: "Add tags", exact: true });
  await tags.fill("#components/b");
  await page.getByRole("option", { name: "components/buttons", exact: true }).click();
  await expect(form.getByRole("button", { name: "Remove tag components/buttons", exact: true })).toBeVisible();
  await tags.fill("#new-inspiration");
  await expect(page.getByRole("option", { name: "Add #new-inspiration", exact: true })).toBeVisible();
  await tags.press("Enter");
  await expect(form.getByRole("button", { name: "Remove tag new-inspiration", exact: true })).toBeVisible();
  await expect(input).toHaveValue(draft);
  await page.setViewportSize({ width: 360, height: 780 });
  const bounds = (await form.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(360);
  await expect(form.locator("[role=alert]")).toHaveCount(0);
  await toggle.click();
  await expect(tags).toHaveCount(0);
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(form.getByRole("button", { name: "Remove tag new-inspiration", exact: true })).toBeVisible();
  await form.getByRole("button", { name: "Close", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Search inspirations", exact: true });
  const idle = await search.evaluate((el) => getComputedStyle(el).backgroundColor);
  await search.hover();
  await expect(search).toHaveCSS("background-color", idle); // D-133
});

test("Filters stay available for setup before drafting a search", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await showDock(page);
  const dock = page.getByRole("toolbar", { name: "Canvas tools" }); // D-132: search and Filters share the dock
  const input = dock.getByRole("searchbox", { name: "Search inspirations", exact: true });
  const filters = dock.getByRole("button", { name: "Filters", exact: true });
  await filters.click();
  const panel = page.getByRole("dialog", { name: "Filters", exact: true });
  await panel.getByRole("switch", { name: "Tags", exact: true }).click();
  await expect(input).toHaveValue("");
  await expect(dock).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(filters).toBeFocused();
  await input.fill("motion");
  await expect(input).toHaveValue("motion");
});


test("the AI hint opens Settings without losing the Add draft", async ({ page }) => {
  await showDock(page);
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  const input = page.getByLabel("Links, and what they are", { exact: true });
  await input.fill("A draft I want to keep");
  const status = page.getByRole("button", { name: "AI unavailable", exact: true });
  await status.focus();
  await status.press("Enter");
  const hint = page.getByRole("dialog", { name: "AI connection", exact: true });
  await hint.getByRole("button", { name: "Enable AI in Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  await expect(input).toHaveValue("A draft I want to keep");
});

test("tag input keeps focus on its composer instead of an inner outline", async ({ page }) => {
  await page.goto("/tokens#workspace");
  const form = page.getByRole("form", { name: "Add inspiration", exact: true });
  await form.getByRole("button", { name: "Add a tag", exact: true }).click();
  const tags = form.getByRole("combobox", { name: "Add tags", exact: true });
  await expect(tags).toBeFocused();
  await expect(tags).toHaveCSS("outline-style", "none");
});

test("dock search is ready to type without opening a panel", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tokens/workspace?sample=1");
  const dock = page.getByRole("toolbar", { name: "Canvas tools" });
  const search = dock.getByRole("searchbox", { name: "Search inspirations", exact: true });
  await expect(search).toBeVisible();
  await expect(dock.getByRole("button", { name: "Search", exact: true })).toHaveCount(0);
  await dock.getByRole("button", { name: "Filters", exact: true }).click();
  await expect(search).toHaveValue("");
  await page.keyboard.press("Escape");
  await search.fill("motion");
  await search.press("Escape");
  await expect(search).toHaveValue("");
  await page.keyboard.press("/");
  await expect(search).toBeFocused();
  await page.setViewportSize({ width: 360, height: 780 });
  const bounds = (await dock.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(360);
});

test("new AI connection card and search stay usable", async ({ page }) => {
  await page.goto("/tokens/workspace?sample=1");
  const dock = page.getByRole("toolbar", { name: "Canvas tools" });
  const search = dock.getByRole("searchbox");
  await expect(dock).toHaveCSS("border-top-left-radius", "9999px");
  await expect(search).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await search.hover();
  await expect(search).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  await page.getByText("Advanced: use your own AI key", { exact: true }).click();
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  const provider = await page.getByRole("combobox", { name: "Provider", exact: true }).boundingBox();
  const key = await page.getByLabel("API key", { exact: true }).boundingBox();
  expect(provider!.height).toBe(key!.height);
  expect(key!.y).toBeGreaterThan(provider!.y + provider!.height);
});

test("AI offline notice opens Settings and stays dismissed during search", async ({ page }) => {
  await page.goto("/tokens/workspace?sample=1");
  const notice = page.locator("[data-sonner-toast]").filter({hasText:"AI offline. Search still works."});
  const search = page.getByRole("toolbar", { name: "Canvas tools" }).getByRole("searchbox");
  await expect(notice).toBeVisible();
  await expect(notice).toHaveCSS("backdrop-filter", "blur(20px) saturate(1.1)");
  await expect(notice).toHaveCSS("padding", "8px 12px");
  await expect(page.getByRole("toolbar").getByRole("button", { name: "AI unavailable", exact: true })).toHaveCount(0);
  // D-424: Settings first, then a small quiet close icon.
  expect(await notice.getByRole("button").evaluateAll(buttons => buttons.map(b => b.getAttribute("aria-label") ?? b.textContent))).toEqual(["Settings", "Dismiss AI offline notice"]);
  await expect(notice.getByRole("button", { name: "Dismiss AI offline notice" })).toHaveCSS("width", "28px");
  await notice.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Settings", exact: true })).toBeVisible();
  await expect(notice).toHaveCount(0); // let it fade before the panel closes and brings it back
  await page.getByRole("dialog", { name: "Settings", exact: true }).getByRole("button", { name: "Apply", exact: true }).click(); // D-428
  await expect(page.getByRole("dialog", { name: "Settings", exact: true })).toHaveCount(0);
  await notice.getByRole("button", { name: "Dismiss AI offline notice" }).click();
  await expect(notice).toHaveCount(0);
  await expect(search).toBeFocused();
  await search.fill("motion");
  await search.press("Escape");
  await expect(notice).toHaveCount(0);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`tag row expands and collapses with ${reducedMotion} motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/tokens#workspace");
    const form = page.getByRole("form", { name: "Add inspiration", exact: true });
    const toggle = form.getByRole("button", { name: "Add a tag", exact: true });
    const height = (await form.boundingBox())!.height;
    await expect(form).toHaveCSS("border-top-left-radius", "28px");
    if (reducedMotion === "no-preference") await form.evaluate(el => {
      const heights: number[] = [];
      new ResizeObserver(() => { heights.push(el.getBoundingClientRect().height); (el as HTMLElement).dataset.heights = JSON.stringify(heights); }).observe(el);
    });
    await toggle.click();
    const reveal = form.locator(".composer-tags-reveal");
    await expect(reveal).toHaveCSS("animation-name", reducedMotion === "reduce" ? "none" : "composer-tags-open");
    if (reducedMotion === "no-preference") {
      await expect.poll(() => form.evaluate((el, start) => {
        const heights: number[] = JSON.parse((el as HTMLElement).dataset.heights ?? "[]");
        return heights.some(current => current > start && current < Math.max(...heights));
      }, height)).toBe(true);
    }
    await expect(form).toHaveCSS("border-top-left-radius", "28px");
    await expect.poll(async () => (await form.boundingBox())!.height).toBeGreaterThan(height + 30);
    const tags = form.getByRole("combobox", { name: "Add tags", exact: true });
    await tags.fill("#motion");
    await page.getByRole("option", { name: "motion", exact: true }).click();
    await expect(form.getByRole("button", { name: "Remove tag motion", exact: true })).toBeVisible();
    await expect(reveal).toHaveCSS("opacity", "1");
    const expanded = (await reveal.boundingBox())!.height;
    await toggle.click();
    if (reducedMotion === "no-preference") {
      await expect(reveal).toHaveCSS("animation-name", "composer-tags-close");
      await expect.poll(async () => {
        const current = await reveal.boundingBox();
        return !!current && current.height > 0 && current.height < expanded;
      }).toBe(true);
    }
    await expect(tags).toBeHidden();
    // Three rows (D-264): text, then the tags, then the actions; the pill keeps its corners.
    await expect(form).toHaveCSS("border-bottom-left-radius", "28px");
    const chipBottom = (await form.getByRole("button", { name: "Remove tag motion", exact: true }).boundingBox())!;
    const addTop = (await form.getByRole("button", { name: "Add", exact: true }).boundingBox())!;
    expect(chipBottom.y + chipBottom.height).toBeLessThan(addTop.y);
    const bounds = (await form.boundingBox())!;
    await page.screenshot({ path: test.info().outputPath("concentric-tags.png"), clip: { x: bounds.x - 8, y: bounds.y - 8, width: bounds.width + 16, height: bounds.height + 16 } });
    // Picked tags stay visible as chips after tag mode closes (D-180); removing the last one restores the pill.
    await form.getByRole("button", { name: "Remove tag motion", exact: true }).click();
    await expect.poll(async () => (await form.boundingBox())!.height).toBe(height);
  });
}

for (const width of [1280, 360]) {
  test(`Settings stays the same size while AI loads at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    let release!: () => void;
    const ready = new Promise<void>((resolve) => { release = resolve; });
    await page.route(/\/tokens(\/workspace)?(\?.*)?$/, async (route) => {
      if (route.request().method() === "POST") await ready;
      await route.continue();
    });
    await page.goto("/tokens#workspace");
    await page.getByRole("button", { name: "Open profile menu" }).click();
    await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
    const settings = page.getByRole("dialog", { name: "Settings", exact: true });
    await expect(settings.getByRole("status", { name: "Loading AI usage", exact: true })).toBeVisible();
    const before = (await settings.boundingBox())!;
    release();
    await expect(settings.getByText("Usage unavailable right now.", { exact: true })).toBeVisible();
    await expect(settings.locator("details")).not.toHaveAttribute("open");
    const after = (await settings.boundingBox())!;
    expect(after.height).toBe(before.height);
    expect(after.y).toBe(before.y);
  });
}

test("search shows matches on canvas and only notifies for no results", async ({ page }) => {
  await page.goto("/tokens/workspace?sample=1");
  const search = page.getByRole("toolbar", { name: "Canvas tools" }).getByRole("searchbox");
  const notice = page.locator("[data-sonner-toast]").filter({hasText:"No results found."});
  await search.fill("motion");
  await expect(page.locator(".workspace")).toHaveAttribute("data-loading", "false");
  await expect(page.getByText(/^\d+ links? match/)).toHaveCount(0);
  await expect(notice).toHaveCount(0);
  await search.fill("qzxvplm987654");
  await expect(notice).toHaveCount(0);
  await search.press("Enter");
  await expect(notice).toBeVisible();
  await notice.getByRole("button", { name: "Dismiss no results notice" }).click();
  await expect(notice).toHaveCount(0);
  await expect(search).toBeFocused();
  await search.fill("qzxvplm987655");
  await search.press("Enter");
  await expect(notice).toBeVisible();
  await search.fill("");
  await expect(notice).toHaveCount(0);
});

test("search pager browses graph results", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await showDock(page);
  const dock = page.getByRole("toolbar", { name: "Canvas tools" });
  const search = dock.getByRole("searchbox");
  await search.fill("pricing");
  await search.press("Enter");
  const counter = dock.getByRole("status", { name: "Search result position", exact: true });
  await expect(counter).toHaveText(/^1 \/ [2-9]\d*$/);
  const card = page.locator("[data-node-preview]");
  await expect(card).toBeVisible();
  const first = await card.getAttribute("aria-label");
  const previous = dock.getByRole("button", { name: "Previous search result" });
  const next = dock.getByRole("button", { name: "Next search result" });
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(counter).toHaveText(/^2 \/ /);
  await expect(card).not.toHaveAttribute("aria-label", first!);
  await previous.click();
  await expect(card).toHaveAttribute("aria-label", first!);
  await expect(counter).toHaveText(/^1 \/ /);
  await page.keyboard.press("ArrowRight");
  await expect(counter).toHaveText(/^2 \/ /);
  await next.click();
  await expect(counter).toHaveText("3 / 3");
  await expect(next).toBeDisabled();
  await page.setViewportSize({ width: 360, height: 780 });
  const bounds = (await dock.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(360);
  await search.fill("button");
  await search.press("Enter");
  await expect(counter).toHaveText(/^1 \/ /);
  await search.fill("qzxvplm987654");
  await search.press("Enter");
  await expect(counter).toHaveCount(0);
  await search.fill("");
  await expect(counter).toHaveCount(0);
});

test("Add with words but no link shows a bottom toast and keeps the text", async ({ page }) => {
  await page.goto("/tokens#workspace");
  const box = page.getByRole("combobox", { name: "Links, and what they are" });
  await box.fill("a calm onboarding flow");
  await box.press("Enter");
  const toast = page.locator("[data-sonner-toast]", { hasText: "No asset found. Please attach a link to add." });
  await expect(toast).toBeVisible();
  await expect(toast).toHaveAttribute("data-y-position", "bottom");
  await expect(box).toHaveValue("a calm onboarding flow");
});

test("the grid shows every link, then the same search as the graph (D-440)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await showDock(page);
  const dock = page.getByRole("toolbar", { name: "Canvas tools" });
  await page.getByRole("radio", { name: "Grid", exact: true }).click();
  const cards = page.getByRole("list", { name: "Saved links", exact: true }).locator(":scope > li");
  expect(await cards.count()).toBeGreaterThan(20);
  await expect(page).toHaveURL(/layout=grid/);
  await expect(dock.getByRole("button", { name: "Reset view", exact: true })).toBeDisabled(); // nothing to fit
  await dock.getByRole("searchbox").fill("pricing");
  await dock.getByRole("searchbox").press("Enter");
  await expect(cards).toHaveCount(3);
  await dock.getByRole("button", { name: "Next search result" }).click();
  await expect(cards.nth(1)).toBeInViewport();
  await dock.getByRole("searchbox").fill("qzxvplm987654");
  await dock.getByRole("searchbox").press("Enter");
  await expect(page.getByText("No links here. Try another search or filter.", { exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "Graph", exact: true }).click();
  await expect(page).not.toHaveURL(/layout=grid/);
  await expect(dock.getByRole("button", { name: "Reset view", exact: true })).toBeEnabled();
});

for (const motion of ["no-preference", "reduce"] as const) test(`graph cards grow from their node and shrink back (D-439, ${motion})`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: motion });
  await showDock(page);
  await page.evaluate(() => {
    const seen: { scale: number; leaving: boolean }[] = [];
    (window as unknown as { seen: typeof seen }).seen = seen;
    const sample = () => {
      const card = document.querySelector("[data-node-preview]");
      if (card) seen.push({ scale: Number(getComputedStyle(card).scale) || 1, leaving: card.hasAttribute("data-leaving") });
      requestAnimationFrame(sample);
    };
    sample();
  });
  const search = page.getByRole("toolbar", { name: "Canvas tools" }).getByRole("searchbox");
  await search.fill("pricing");
  await search.press("Enter");
  const card = page.locator("[data-node-preview]");
  await expect(card).toBeVisible();
  await expect(card).toHaveCSS("scale", /^(1|none)$/);
  await expect(card).toHaveCSS("opacity", "1");
  await page.getByRole("region", { name: "Graph canvas" }).locator("canvas").click({ position: { x: 640, y: 40 } });
  await expect(card).toHaveCount(0);
  const seen = await page.evaluate(() => (window as unknown as { seen: { scale: number; leaving: boolean }[] }).seen);
  const smallest = (leaving: boolean) => Math.min(1, ...seen.filter(frame => frame.leaving === leaving).map(frame => frame.scale));
  if (motion === "reduce") expect([smallest(false), smallest(true)]).toEqual([1, 1]);
  else { expect(smallest(false)).toBeLessThan(0.9); expect(smallest(true)).toBeLessThan(1); }
});
