import { expect, test, type Locator } from "@playwright/test";

async function expansionFrames(form: Locator) {
  return form.evaluate(async element => {
    const samples: { width: number; base: number; reveal: number; height: number }[] = [];
    const sample = () => {
      const box = element.getBoundingClientRect();
      const reveal = element.querySelector(".composer-tags-reveal")!.getBoundingClientRect().height;
      samples.push({ width: box.width, height: box.height, reveal, base: box.height - reveal });
    };
    sample();
    (element.querySelector('[aria-label="Add a tag"]') as HTMLButtonElement).click();
    const start = performance.now();
    while (performance.now() - start < 400) { await new Promise(requestAnimationFrame); sample(); }
    return samples;
  });
}

for (const width of [390, 1316]) test(`Add tag expands smoothly without width or chip jumps at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1244 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/tokens?show=untagged#workspace");
  const form = page.getByRole("form", { name: "Add inspiration", exact: true });
  const toggle = form.getByRole("button", { name: "Add a tag", exact: true });
  await toggle.scrollIntoViewIfNeeded();
  const frames = await expansionFrames(form);
  await expect(form.locator(".composer-tags-reveal")).toHaveCSS("animation-duration", "0.28s");
  for (const frame of frames) {
    expect(frame.width).toBeCloseTo(frames[0].width, 1);
    expect(frame.base).toBeCloseTo(frames[0].base, 1);
  }
  expect(frames.some(frame => frame.reveal > 0 && frame.reveal < frames.at(-1)!.reveal - 1)).toBe(true);
  for (let i = 1; i < frames.length; i++) expect(frames[i].height).toBeGreaterThanOrEqual(frames[i - 1].height - 0.1);
  const tags = form.getByRole("combobox", { name: "Add tags", exact: true });
  await expect(tags).toBeFocused();
  await expect(tags).toHaveAttribute("placeholder", "Start typing #tag or #tag/nested to add tags");
  await expect(tags).toHaveCSS("outline-style", "none");
  await tags.fill("#motion");
  await tags.press("Enter");
  await toggle.click();
  await expect(tags).toHaveCount(0);
  const chip = form.getByRole("button", { name: "Remove tag motion", exact: true });
  await expect(chip).toBeVisible();
  const selectedFrames = await expansionFrames(form);
  for (const frame of selectedFrames) expect(frame.base).toBeCloseTo(selectedFrames[0].base, 1);
  await expect(chip).toBeVisible();
  await form.screenshot({ path: `test-results/add-tags-smooth-${width}.png` });
  await tags.press("Escape");
  await expect(tags).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await toggle.click();
  await expect(tags).toBeFocused();
  await expect(form.locator(".composer-tags-reveal")).toHaveCSS("animation-name", "none");
});
