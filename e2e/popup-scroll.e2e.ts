import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) test(`popup headers and action rows stay fixed at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tokens#workspace");
  const profile = page.getByRole("button", { name: "Open profile menu", exact: true });
  for (const name of ["Feedback", "Profile", "Settings", "Export graph"]) {
    await profile.click();
    await page.getByRole("menuitem", { name: name === "Profile" ? "Edit profile" : name, exact: true }).click();
    const popup = page.getByRole("dialog", { name, exact: true });
    const body = popup.locator("[data-popup-body]");
    const header = popup.locator('[data-slot="dialog-header"]');
    const footer = popup.locator("[data-popup-footer]");
    if (name === "Feedback") {
      // A visitor can resize the textarea as in the reported overflow.
      await popup.getByLabel("What could be better?").evaluate(field => { field.style.height = "1200px"; });
    }
    if (name === "Settings") { await popup.locator("summary").click(); await expect(popup.getByRole("button", { name: "Add new", exact: true })).toBeEnabled(); }
    const edge = await (await footer.count() ? footer : body).evaluate(element => { const s = getComputedStyle(element); return [s.paddingLeft, s.paddingRight, s.paddingBottom]; });
    expect(edge[2]).toBe(edge[0]);
    expect(edge[2]).toBe(edge[1]);
    if (name === "Settings") {
      await expect(popup.getByRole("list", { name: "AI connections", exact: true })).toHaveCount(0);
      await expect.poll(() => popup.locator("details").evaluate(details => { const body = details.closest("[data-popup-body]")!; body.scrollTop = body.scrollHeight; return Math.abs(body.getBoundingClientRect().bottom - details.getBoundingClientRect().bottom - parseFloat(getComputedStyle(body).paddingBottom)); })).toBeLessThan(0.5);
    }
    const headerBefore = (await header.boundingBox())!;
    const footerBefore = await footer.count() ? await footer.boundingBox() : null;
    const pageBefore = await page.evaluate(() => scrollY);
    await body.evaluate(element => { element.scrollTop = element.scrollHeight; });
    await expect(body).toHaveCSS("mask-image", /linear-gradient/);
    expect((await header.boundingBox())!.y).toBeCloseTo(headerBefore.y, 0);
    if (footerBefore) {
      expect((await footer.boundingBox())!.y).toBeCloseTo(footerBefore.y, 0);
      for (const button of await footer.getByRole("button").all()) await expect(button).toBeInViewport();
    }
    if (name === "Feedback" || name === "Profile") expect(await body.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    expect(await popup.evaluate(element => element.scrollTop)).toBe(0);
    expect(await page.evaluate(() => scrollY)).toBe(pageBefore);
    await expect(popup.getByRole("button", { name: "Close", exact: true })).toBeInViewport();
    if (name === "Feedback") await popup.screenshot({ path: `test-results/feedback-fixed-actions-${width}.png` });
    await page.keyboard.press("Escape");
    await expect(profile).toBeFocused();
  }
  await page.getByRole("radio", { name: "Popular", exact: true }).click();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  const filters = page.getByRole("dialog", { name: "Filters", exact: true });
  await filters.getByRole("button", { name: "Advanced", exact: true }).click();
  const title = filters.getByText("Filters", { exact: true });
  const before = (await title.boundingBox())!;
  await filters.locator("[data-popup-body]").evaluate(element => { element.scrollTop = element.scrollHeight; });
  expect((await title.boundingBox())!.y).toBeCloseTo(before.y, 0);
  expect(await filters.evaluate(element => element.scrollTop)).toBe(0);
  await expect(filters.getByRole("button", { name: "Close", exact: true })).toBeInViewport();
});
