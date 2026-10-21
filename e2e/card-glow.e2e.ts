import { expect, test } from "@playwright/test";

test("shared glow follows cards and highlights the complete How it works panel", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const selector of [".landing-card", "#how", ".landing-stories article"]) {
    const card = page.locator(selector).first();
    await card.scrollIntoViewIfNeeded();
    await card.hover({ position: { x: 32, y: 32 } });
    await expect.poll(() => card.evaluate(el => Math.abs(parseFloat((el as HTMLElement).style.getPropertyValue("--pointer-x")) - 32))).toBeLessThan(2);
    expect(await card.evaluate(el => getComputedStyle(el, "::after").opacity)).toBe("0.42");
    if (selector === "#how") await card.screenshot({ path: "test-results/how-panel-glow.png" });
  }
  await expect(page.locator(".landing-how-art .card-glow")).toHaveCount(0);

  const cards = page.locator(".landing-cards > .card-glow");
  await cards.first().hover({ position: { x: 30, y: 30 } });
  await expect(cards.nth(1)).toHaveCSS("--pointer-x", /px/);
  expect(await cards.nth(1).evaluate(el => getComputedStyle(el, "::after").opacity)).toBe("0.42");
  expect(await cards.nth(1).evaluate(el => getComputedStyle(el, "::before").opacity)).toBe("0.65");
  const points = await cards.evaluateAll(elements => elements.map(el => el.getBoundingClientRect().left + parseFloat((el as HTMLElement).style.getPropertyValue("--pointer-x"))));
  expect(Math.max(...points) - Math.min(...points)).toBeLessThan(2);

});

test("dynamic graph preview glows without moving or blocking its controls", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "pricing", exact: true }).click();
  await page.locator(".landing-demo-hint button").first().click();
  const card = page.locator("[data-node-preview]");
  await expect(card).toBeVisible();
  await expect(card).toHaveCSS("position", "absolute");
  await card.hover();
  await expect(card).toHaveCSS("--pointer-x", /px/);
  const link = card.getByRole("link", { name: "Open", exact: true });
  await page.keyboard.press("Tab");
  await link.focus();
  await expect(link).toBeFocused();
  await expect(card).toHaveCSS("--pointer-x", "50%");
  expect(await card.evaluate(el => getComputedStyle(el, "::after").pointerEvents)).toBe("none");
  expect(await card.evaluate(el => getComputedStyle(el, "::after").transitionDuration)).toBe("0s");
});
