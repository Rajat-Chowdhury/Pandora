import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) test(`timed-first toast stack comparison at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tokens/toasts");
  await page.clock.install();
  await page.getByRole("button", { name: "Replay timed-first stack" }).click();
  await page.clock.runFor(3000);
  const toasts = page.locator('[data-sonner-toast]');
  await expect(toasts).toHaveCount(4);
  await expect(toasts.first()).toHaveAttribute("data-expanded", "true");
  const boxes = await toasts.evaluateAll(elements => elements.map(element => {
    const box = element.getBoundingClientRect();
    return { x: box.x, y: box.y, right: box.right, bottom: box.bottom };
  }).sort((a, b) => a.y - b.y));
  for (const [i, box] of boxes.entries()) {
    expect(box.x).toBeGreaterThanOrEqual(15);
    expect(box.right).toBeLessThanOrEqual(width - 15);
    if (i) expect(box.y - boxes[i - 1].bottom).toBeGreaterThanOrEqual(7);
  }
  const undo = page.locator('.undo-toast-fixed');
  await expect(undo.getByRole('button', { name: 'Undo' })).toBeVisible();
  expect(await undo.evaluate(element => getComputedStyle(element.querySelector('[data-content]')!, '::after').backgroundImage)).toContain('linear-gradient');
  await page.screenshot({ path: `test-results/toast-stack-${width}.png` });
  await page.clock.runFor(8000);
  await expect(undo).toHaveCount(0);
  await expect(toasts.first()).toHaveAttribute("data-expanded", "false");
  await expect(page.getByText("Offline. Edits stay on this device.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Clear toasts" }).click();
  await page.clock.runFor(500);
  await expect(toasts).toHaveCount(0);
  await page.getByRole("button", { name: "Replay timed-first stack" }).click();
  await page.clock.runFor(3000);
  await expect(toasts.first()).toHaveAttribute("data-expanded", "true");
  await page.getByRole("button", { name: "Dismiss timed toast" }).click();
  await page.clock.runFor(500);
  await expect(toasts.first()).toHaveAttribute("data-expanded", "false");
});
