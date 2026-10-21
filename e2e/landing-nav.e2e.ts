import { expect, test } from "@playwright/test";

for (const { width, height, reduced } of [{ width: 1440, height: 900, reduced: false }, { width: 1440, height: 900, reduced: true }, { width: 1478, height: 1244, reduced: false }, { width: 768, height: 900, reduced: false }]) test(`section navigation aligns below the header (${width}×${height}, ${reduced ? "reduced" : "animated"})`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
  await page.goto("/");
  const nav = width < 900 ? page.getByRole("navigation", { name: "Mobile sections" }) : page.getByRole("navigation", { name: "Sections" });
  await page.locator(".landing-footer").scrollIntoViewIfNeeded();
  for (const [name, id] of [["Features", "features"], ["Stories", "stories"], ["How it works", "how"], ["Features", "features"]]) {
    if (width < 900) await page.getByRole("button", { name: "Open navigation" }).click();
    await nav.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
    await expect.poll(async () => page.locator(`#${id}`).evaluate(element => Math.abs(element.getBoundingClientRect().top - (element.id === "how" ? 116 : 64))), { timeout: 10000 }).toBeLessThan(2);
  }
});

test("direct section links and refreshes retain the heading alignment", async ({ page }) => {
  await page.setViewportSize({ width: 1478, height: 1244 });
  for (const id of ["how", "features", "stories"]) {
    await page.goto(`/#${id}`);
    await expect.poll(() => page.locator(`#${id}`).evaluate(el => Math.abs(el.getBoundingClientRect().top - (el.id === "how" ? 116 : 64))), { timeout: 10000 }).toBeLessThan(2);
    await page.reload();
    await expect.poll(() => page.locator(`#${id}`).evaluate(el => Math.abs(el.getBoundingClientRect().top - (el.id === "how" ? 116 : 64))), { timeout: 10000 }).toBeLessThan(2);
  }
});
